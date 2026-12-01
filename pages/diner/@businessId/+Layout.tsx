
import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { usePageContext } from 'vike-react/usePageContext';
import { motion, AnimatePresence } from 'framer-motion';
import { UtensilsCrossed, ClipboardList, Star, X, PartyPopper, Gift } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useDiscoveryProfile, useDiscoveryFloors } from '@/features/discovery/useDiscovery';
import {
    useBusinessSeatedReservation,
    useActiveDineInOrder,
    useActiveOrderDetail,
    ACTIVE_ORDER_STATUSES,
    TERMINAL_ORDER_STATUSES,
} from '@/features/diner-mode/useDinerMode';
import { useDinerModeStore } from '@/features/diner-mode/DinerModeStore';
import DinerModeHeader from '@/components/diner-mode/DinerModeHeader';
import DinerCallWaiterButton from '@/components/diner-mode/DinerCallWaiterButton';
import DinerOnboardingHint from '@/components/diner-mode/DinerOnboardingHint';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { getTableCookie, setTableCookie, getGuestOrderCookie, clearGuestOrderCookie, getDinerOnboardingSeen, setDinerOnboardingSeen } from '@/utils/cookies';

const DinerLayout = ({ children }: { children: React.ReactNode }) => {
    const { t } = useTranslation('diner');
    const pageContext = usePageContext();
    const businessId = pageContext.routeParams?.businessId as string;
    const currentPath = pageContext.urlPathname;
    const isLoggedIn = !!pageContext.user;

    const { data: profile, isLoading, isError } = useDiscoveryProfile(businessId);
    const { data: floors } = useDiscoveryFloors(businessId);
    const { data: reservation } = useBusinessSeatedReservation(businessId);
    const { data: myOrderSummary } = useActiveDineInOrder(businessId);
    const {
        cart, orderReadyId, setOrderReadyId, scannedTableId, setScannedTableId,
        guestOrderId, setGuestOrderId, dismissedOrderId, setDismissedOrderId,
        ensureBusinessScope,
    } = useDinerModeStore();

    // The persisted cart/dismissedOrderId (KAN-105) belong to a specific business —
    // reset them if this tab's sessionStorage still holds another business's visit.
    useEffect(() => {
        ensureBusinessScope(businessId);
    }, [businessId, ensureBusinessScope]);

    // Logged-in diners are looked up via their account; guests have no account,
    // so the order id they were handed at checkout time (held in a cookie) is
    // the only thing that lets them find their own order again.
    const rawActiveOrderId = isLoggedIn ? myOrderSummary?.id : (guestOrderId ?? undefined);
    // A dismissed order (see tableMismatch below) must stop being "mine" for the
    // rest of this session (KAN-104) — a fresh table scan beats a stale order.
    const activeOrderId = rawActiveOrderId === dismissedOrderId ? undefined : rawActiveOrderId;
    const { data: activeOrderSummary } = useActiveOrderDetail(businessId, activeOrderId);

    // A guest/diner with an open dine-in order at one table who then scans a
    // DIFFERENT table's QR must never be silently kept on the old table — ask
    // which one they mean instead (KAN-104).
    const tableMismatch =
        !!scannedTableId &&
        !!activeOrderSummary?.tableId &&
        activeOrderSummary.tableId !== scannedTableId &&
        activeOrderSummary.id !== dismissedOrderId &&
        ACTIVE_ORDER_STATUSES.includes(activeOrderSummary.status as any);

    const continueOldTable = () => {
        // Keep following the order's own table — realign both the in-memory store
        // and the cookie (set by the /tbl scan) so a reload doesn't re-surface the
        // fresh scan and ask again.
        setScannedTableId(activeOrderSummary!.tableId, undefined);
        setTableCookie(businessId, activeOrderSummary!.tableId);
    };

    const startNewTable = () => {
        setDismissedOrderId(activeOrderSummary!.id);
    };

    const [entryVisible, setEntryVisible] = useState(false);
    const [exitVisible, setExitVisible] = useState(false);
    const hasSeatedReservation = !!reservation;

    // Only a genuine reservation-based seating gets the "You're seated at X"
    // banner — it used to show unconditionally on every Diner Mode page load,
    // which was harmless while the only ways to land here implied real
    // seating (a table scan or an active order), but became misleading once
    // the Loyalty tab let a customer land here without either.
    useEffect(() => {
        if (!hasSeatedReservation) return;
        setEntryVisible(true);
        const t = setTimeout(() => setEntryVisible(false), 3000);
        return () => clearTimeout(t);
    }, [hasSeatedReservation]);

    // Hydrate from the cookies dropped when the table was scanned / an order was
    // placed as a guest — only trust them for the business they were set for.
    useEffect(() => {
        const scanned = getTableCookie();
        setScannedTableId(
            scanned?.businessId === businessId ? scanned.tableId : null,
            scanned?.qrToken,
        );

        const guestOrder = getGuestOrderCookie();
        setGuestOrderId(guestOrder?.businessId === businessId ? guestOrder.orderId : null);
    }, [businessId, setScannedTableId, setGuestOrderId]);

    // Once a guest's order reaches a terminal state, stop tracking it —
    // otherwise a finished order would keep "claiming" the table forever.
    useEffect(() => {
        if (
            !isLoggedIn &&
            activeOrderSummary &&
            TERMINAL_ORDER_STATUSES.includes(activeOrderSummary.status as any)
        ) {
            clearGuestOrderCookie();
            setGuestOrderId(null);
        }
    }, [isLoggedIn, activeOrderSummary, setGuestOrderId]);

    const resolvedTableId = reservation?.tableId ?? activeOrderSummary?.tableId ?? scannedTableId ?? null;
    const resolvedTable = floors?.flatMap((f) => f.tables ?? []).find((t) => t.id === resolvedTableId);
    const tableLabel = resolvedTable ? (resolvedTable.name || t('layout.table_fallback', { number: resolvedTable.number })) : resolvedTableId;

    const hasActiveOrder =
        !!activeOrderSummary &&
        ACTIVE_ORDER_STATUSES.includes(activeOrderSummary.status as any);
    const hasScannedTable = !!scannedTableId;

    // Checking your points balance isn't a "dining session" — exempt the loyalty
    // tab so a customer visiting it outside of an active table/order isn't
    // auto-redirected home a few seconds after landing on their own balance.
    const isLoyaltyActive = currentPath === `/diner/${businessId}/loyalty`;

    useEffect(() => {
        if (isLoading) return;
        // On the very first render after a table scan, the cookie-hydration effect
        // above hasn't flushed scannedTableId into the store yet, so this effect can
        // run once against a stale hasScannedTable === false. Without resetting back
        // to false once the real state arrives, that stale pass would permanently
        // arm the 12s auto-exit redirect on every single table-scan visit (KAN-72).
        if (!hasSeatedReservation && !hasActiveOrder && !hasScannedTable && cart.length === 0 && !isLoyaltyActive) {
            setExitVisible(true);
        } else {
            setExitVisible(false);
        }
    }, [hasSeatedReservation, hasActiveOrder, hasScannedTable, isLoading, cart.length, isLoyaltyActive]);

    // One-time, plain-language explainer for the self-order paradigm itself, shown only once
    // this device actually has something to order against (not on the loyalty-only landing
    // the exit-redirect effect above already covers) — see DinerOnboardingHint.
    const [onboardingVisible, setOnboardingVisible] = useState(false);
    useEffect(() => {
        if (!isLoading && !getDinerOnboardingSeen() && (hasSeatedReservation || hasActiveOrder || hasScannedTable)) {
            setOnboardingVisible(true);
        }
    }, [isLoading, hasSeatedReservation, hasActiveOrder, hasScannedTable]);

    const dismissOnboarding = () => {
        setDinerOnboardingSeen();
        setOnboardingVisible(false);
    };

    // Auto-dismiss the order-ready banner when the order moves to completed
    useEffect(() => {
        if (
            orderReadyId &&
            activeOrderSummary?.id === orderReadyId &&
            activeOrderSummary?.status === 'completed'
        ) {
            setOrderReadyId(null);
        }
    }, [activeOrderSummary?.status, activeOrderSummary?.id, orderReadyId, setOrderReadyId]);

    const showOrderReadyBanner =
        !!orderReadyId && activeOrderSummary?.id === orderReadyId;

    // 12s (not the original 3.5s) and cancellable by tapping the card — someone reading
    // slowly, or still deciding whether to leave a review, shouldn't get redirected out
    // from under them before they've even finished reading two sentences.
    const [exitRedirectCancelled, setExitRedirectCancelled] = useState(false);
    const exitRedirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    useEffect(() => {
        if (exitVisible && !exitRedirectCancelled) {
            exitRedirectTimerRef.current = setTimeout(() => { window.location.href = '/'; }, 12000);
            return () => {
                if (exitRedirectTimerRef.current) clearTimeout(exitRedirectTimerRef.current);
            };
        }
    }, [exitVisible, exitRedirectCancelled]);

    const cancelExitRedirect = () => {
        if (exitRedirectTimerRef.current) {
            clearTimeout(exitRedirectTimerRef.current);
            exitRedirectTimerRef.current = null;
        }
        setExitRedirectCancelled(true);
    };

    const orderBadgeCount =
        (activeOrderSummary?.items?.length ?? 0) + cart.reduce((s, i) => s + i.quantity, 0);

    const isMenuActive =
        currentPath === `/diner/${businessId}` ||
        currentPath === `/diner/${businessId}/menu`;
    const isOrderActive = currentPath === `/diner/${businessId}/order`;

    if (isLoading) {
        return (
            <div className="flex flex-col h-dvh bg-background">
                <div className="h-14 border-b flex items-center px-4 gap-3">
                    <Skeleton className="w-8 h-8 rounded-full" />
                    <Skeleton className="h-4 w-40" />
                </div>
                <div className="flex-1 p-4 space-y-4">
                    <Skeleton className="h-8 w-48 rounded-full" />
                    {[1, 2, 3, 4].map((i) => (
                        <Skeleton key={i} className="h-24 w-full rounded-2xl" />
                    ))}
                </div>
            </div>
        );
    }

    // An invalid/stale businessId (bad link, deleted business) must not render
    // a permanently blank screen — tell the diner instead of leaving them stuck.
    if (isError || !profile) {
        return (
            <div className="h-dvh w-screen flex flex-col items-center justify-center bg-background text-foreground gap-2 px-6 text-center">
                <h1 className="text-xl font-bold">{t('errors.invalid_link.title')}</h1>
                <p className="text-muted-foreground max-w-sm">{t('errors.invalid_link.description')}</p>
                <a href="/" className="text-primary underline text-sm mt-2">
                    {t('errors.invalid_link.home_link')}
                </a>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-dvh bg-background overflow-hidden">
            <AnimatePresence>
                {entryVisible && (
                    <motion.div
                        initial={{ opacity: 0, y: -20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        transition={{ duration: 0.3 }}
                        className="fixed top-0 inset-x-0 z-50 flex justify-center pointer-events-none"
                    >
                        <div className="mt-4 bg-primary text-primary-foreground rounded-full px-5 py-2 text-sm font-semibold shadow-xl">
                            {t('layout.seated_at', { name: profile.name })}
                        </div>
                    </motion.div>
                )}

                {exitVisible && (
                    <motion.div
                        key="exit"
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="fixed inset-0 z-50 flex items-center justify-center bg-background/90 backdrop-blur-sm px-6"
                    >
                        <div
                            className="bg-card border rounded-3xl p-8 max-w-sm w-full text-center shadow-2xl space-y-4"
                            onClick={cancelExitRedirect}
                        >
                            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto">
                                <Star className="w-8 h-8 text-primary" />
                            </div>
                            <div>
                                <h2 className="text-xl font-bold">{t('layout.exit.title')}</h2>
                                <p className="text-base text-muted-foreground mt-1">
                                    {t('layout.exit.subtitle')}
                                </p>
                            </div>
                            <Button
                                variant="outline"
                                className="w-full rounded-full h-11 text-base"
                                onClick={() => { window.location.href = `/business/${businessId}#reviews`; }}
                            >
                                {t('layout.exit.leave_review')}
                            </Button>
                            {!exitRedirectCancelled && (
                                <p className="text-sm text-muted-foreground">{t('layout.exit.redirecting')}</p>
                            )}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            <AnimatePresence>
                {showOrderReadyBanner && (
                    <motion.div
                        key="order-ready"
                        initial={{ opacity: 0, y: -40 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -40 }}
                        transition={{ duration: 0.3 }}
                        className="fixed top-0 inset-x-0 z-50 flex justify-center px-4 pt-3 pointer-events-none"
                    >
                        <div className="pointer-events-auto flex items-center gap-3 bg-emerald-500 text-white rounded-2xl px-5 py-3 shadow-2xl max-w-sm w-full">
                            <PartyPopper className="w-5 h-5 shrink-0" />
                            <div className="flex-1 min-w-0">
                                <p className="font-semibold text-sm leading-tight">{t('layout.order_ready.title')}</p>
                                <p className="text-xs opacity-90">{t('layout.order_ready.description')}</p>
                            </div>
                            <button
                                onClick={() => setOrderReadyId(null)}
                                className="shrink-0 opacity-80 hover:opacity-100 transition-opacity p-1"
                                aria-label={t('layout.order_ready.dismiss')}
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            <DinerOnboardingHint open={onboardingVisible} onDismiss={dismissOnboarding} />

            {tableMismatch && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/90 backdrop-blur-sm px-6">
                    <div className="bg-card border rounded-3xl p-8 max-w-sm w-full text-center shadow-2xl space-y-4">
                        <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto">
                            <UtensilsCrossed className="w-8 h-8 text-primary" />
                        </div>
                        <div>
                            <h2 className="text-xl font-bold">{t('layout.table_mismatch.title')}</h2>
                            <p className="text-base text-muted-foreground mt-1">
                                {t('layout.table_mismatch.description', {
                                    oldTable: tableLabel ?? t('layout.table_mismatch.fallback_table'),
                                })}
                            </p>
                        </div>
                        <div className="space-y-2">
                            <Button className="w-full rounded-full h-11 text-base" onClick={startNewTable}>
                                {t('layout.table_mismatch.start_new')}
                            </Button>
                            <Button variant="outline" className="w-full rounded-full h-11 text-base" onClick={continueOldTable}>
                                {t('layout.table_mismatch.continue_old')}
                            </Button>
                        </div>
                    </div>
                </div>
            )}

            <DinerModeHeader
                profile={profile}
                tableLabel={tableLabel}
                onExit={() => { window.location.href = '/'; }}
            />

            <main className="flex-1 overflow-hidden flex flex-col">
                {children}
            </main>

            <nav className="shrink-0 border-t border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 shadow-[0_-1px_12px_rgba(0,0,0,0.06)] pb-[env(safe-area-inset-bottom)]">
                <div className="flex items-center h-16">
                    <a
                        href={`/diner/${businessId}/menu`}
                        className={cn(
                            "flex-1 flex flex-col items-center justify-center gap-0.5 h-full transition-colors",
                            isMenuActive
                                ? "text-primary"
                                : "text-muted-foreground hover:text-foreground"
                        )}
                    >
                        <UtensilsCrossed className="w-5 h-5" />
                        <span className="text-xs font-medium">{t('layout.tab_menu')}</span>
                    </a>

                    <a
                        href={`/diner/${businessId}/order`}
                        className={cn(
                            "flex-1 flex flex-col items-center justify-center gap-0.5 h-full transition-colors relative",
                            isOrderActive
                                ? "text-primary"
                                : "text-muted-foreground hover:text-foreground"
                        )}
                    >
                        <div className="relative">
                            <ClipboardList className="w-5 h-5" />
                            {orderBadgeCount > 0 && (
                                <span className="absolute -top-1.5 -right-2 bg-primary text-primary-foreground rounded-full min-w-[16px] h-4 text-[10px] font-bold flex items-center justify-center px-0.5 leading-none">
                                    {orderBadgeCount > 99 ? '99+' : orderBadgeCount}
                                </span>
                            )}
                        </div>
                        <span className="text-xs font-medium">{t('layout.tab_my_order')}</span>
                    </a>

                    <a
                        href={`/diner/${businessId}/loyalty`}
                        className={cn(
                            "flex-1 flex flex-col items-center justify-center gap-0.5 h-full transition-colors",
                            isLoyaltyActive
                                ? "text-primary"
                                : "text-muted-foreground hover:text-foreground"
                        )}
                    >
                        <Gift className="w-5 h-5" />
                        <span className="text-xs font-medium">{t('layout.tab_loyalty')}</span>
                    </a>

                    <div className="flex-1 flex items-center justify-center px-3">
                        {(hasSeatedReservation || hasActiveOrder || hasScannedTable) && (
                            <DinerCallWaiterButton
                                businessId={businessId}
                                tableId={resolvedTableId ?? undefined}
                                reservationId={reservation?.id}
                            />
                        )}
                    </div>
                </div>
            </nav>
        </div>
    );
};

export default DinerLayout;
