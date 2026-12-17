import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
    Receipt,
    MoreHorizontal,
    LifeBuoy,
    FileText,
    RefreshCw,
    ExternalLink,
    LayoutGrid,
    RotateCcw,
    XCircle,
} from "lucide-react";
import { Subscription, SubscriptionStatus } from "@/models/Subscription";
import { useSubscriptions } from "@/features/subscriptions/useSubscriptions";
import { SubscriptionInvoicesSheet } from "./SubscriptionInvoicesSheet";
import { ChangePlanModal } from "./ChangePlanModal";
import { cn } from "@/lib/utils";

const CANCELLABLE_STATUSES: SubscriptionStatus[] = [
    SubscriptionStatus.ACTIVE,
    SubscriptionStatus.ON_TRIAL,
    SubscriptionStatus.TRIALING,
    SubscriptionStatus.PAST_DUE,
];

const PLAN_CHANGEABLE_STATUSES: SubscriptionStatus[] = [
    SubscriptionStatus.ACTIVE,
    SubscriptionStatus.ON_TRIAL,
    SubscriptionStatus.TRIALING,
];

// KAN-116: the pill used to carry the date inline ("Active — renews July 12, 2027"),
// which wrapped onto up to 5 lines at 935px. Keep the pill itself to one short,
// non-wrapping word and put the date in muted text underneath instead.
function StatusBadge({ subscription }: { subscription: Subscription }) {
    const { t, i18n } = useTranslation("management");

    const withDetail = (badge: React.ReactNode, detail?: string | null) => (
        <div className="flex flex-col gap-0.5">
            {badge}
            {detail && <span className="text-xs text-muted-foreground whitespace-nowrap">{detail}</span>}
        </div>
    );

    switch (subscription.status) {
        case SubscriptionStatus.ACTIVE: {
            const renewsAt = subscription.getRenewalDate(i18n.language);
            return withDetail(
                <Badge className="bg-green-100 text-green-700 border border-green-200 hover:bg-green-100 whitespace-nowrap">
                    {t("billing_invoices_table.status.active")}
                </Badge>,
                renewsAt ? t("billing_invoices_table.status.active_detail", { date: renewsAt }) : null
            );
        }
        case SubscriptionStatus.ON_TRIAL:
        case SubscriptionStatus.TRIALING: {
            const endsAt = subscription.getRenewalDate(i18n.language);
            return withDetail(
                <Badge className="bg-blue-100 text-blue-700 border border-blue-200 hover:bg-blue-100 whitespace-nowrap">
                    {t("billing_invoices_table.status.trial")}
                </Badge>,
                endsAt ? t("billing_invoices_table.status.trial_detail", { date: endsAt }) : null
            );
        }
        case SubscriptionStatus.CANCELED: {
            const endsAt = subscription.getEndDate(i18n.language);
            return withDetail(
                <Badge className="bg-amber-100 text-amber-700 border border-amber-200 hover:bg-amber-100 whitespace-nowrap">
                    {t("billing_invoices_table.status.canceled")}
                </Badge>,
                endsAt ? t("billing_invoices_table.status.canceled_with_access_detail", { date: endsAt }) : null
            );
        }
        case SubscriptionStatus.PAST_DUE:
            return (
                <Badge className="bg-red-100 text-red-700 border border-red-200 hover:bg-red-100 whitespace-nowrap">
                    {t("billing_invoices_table.status.payment_failed")}
                </Badge>
            );
        case SubscriptionStatus.PENDING:
            return (
                <Badge className="bg-zinc-100 text-zinc-600 border border-zinc-200 hover:bg-zinc-100 whitespace-nowrap">
                    {t("billing_invoices_table.status.activating")}
                </Badge>
            );
        case SubscriptionStatus.EXPIRED:
            return (
                <Badge className="bg-zinc-100 text-zinc-500 border border-zinc-200 hover:bg-zinc-100 whitespace-nowrap">
                    {t("billing_invoices_table.status.expired")}
                </Badge>
            );
        default:
            return <Badge variant="outline" className="whitespace-nowrap">{subscription.status}</Badge>;
    }
}

export function BillingInvoicesTable({ subscriptions }: { subscriptions: Subscription[] }) {
    const { t, i18n } = useTranslation("management");
    const {
        syncSubscriptionAsync,
        cancelSubscription,
        resumeSubscription,
        fetchPortalUrl,
    } = useSubscriptions();

    const [invoiceSheetOpen, setInvoiceSheetOpen] = useState(false);
    const [selectedSubscription, setSelectedSubscription] = useState<Subscription | null>(null);
    const [changePlanSub, setChangePlanSub] = useState<Subscription | null>(null);
    const [cancelConfirmSub, setCancelConfirmSub] = useState<Subscription | null>(null);
    const [activeSyncId, setActiveSyncId] = useState<string | null>(null);
    const [activeCancelId, setActiveCancelId] = useState<string | null>(null);
    const [activeResumeId, setActiveResumeId] = useState<string | null>(null);

    const handleShowInvoices = (sub: Subscription) => {
        setSelectedSubscription(sub);
        setInvoiceSheetOpen(true);
    };

    const handleSync = async (sub: Subscription) => {
        setActiveSyncId(sub.id);
        try {
            await syncSubscriptionAsync(sub.id);
        } finally {
            setActiveSyncId(null);
        }
    };

    const handleCancelConfirm = async () => {
        if (!cancelConfirmSub) return;
        setActiveCancelId(cancelConfirmSub.id);
        setCancelConfirmSub(null);
        try {
            await cancelSubscription(cancelConfirmSub.id);
        } finally {
            setActiveCancelId(null);
        }
    };

    const handleResume = async (sub: Subscription) => {
        setActiveResumeId(sub.id);
        try {
            await resumeSubscription(sub.id);
        } finally {
            setActiveResumeId(null);
        }
    };

    const handleOpenPortal = async () => {
        try {
            const url = await fetchPortalUrl();
            if (url) window.open(url, "_blank");
        } catch {
            // error handled in mutation
        }
    };

    const isCanceledWithFutureAccess = (sub: Subscription) =>
        sub.status === SubscriptionStatus.CANCELED && sub.endsAt != null && sub.endsAt > new Date();

    // KAN-116 (round 14): the earlier fix (tighter padding, a shorter status pill) still
    // left a 5-column table — Plan, Started, Price, Status, Actions, every cell pinned to
    // whitespace-nowrap — too wide for a 935px card regardless of padding. Below lg, this
    // renders as stacked cards instead of a table at all, so there's nothing to scroll and
    // Actions is never pushed off-screen; the Status/Actions cell content is shared between
    // both layouts so there's one place that knows what a subscription's actions are.
    const renderActions = (sub: Subscription) => {
        const isCancelled = isCanceledWithFutureAccess(sub);
        const canCancel = CANCELLABLE_STATUSES.includes(sub.status);
        const canResume = isCancelled;
        const canChangePlan = PLAN_CHANGEABLE_STATUSES.includes(sub.status);
        const isPending = sub.status === SubscriptionStatus.PENDING;
        const isExpired = sub.status === SubscriptionStatus.EXPIRED;
        const isPastDue = sub.status === SubscriptionStatus.PAST_DUE;
        const syncingThis = activeSyncId === sub.id;
        const resumingThis = activeResumeId === sub.id;
        const cancelingThis = activeCancelId === sub.id;

        return (
            <div className="flex items-center gap-2">
                {isPending && (
                    <Button size="sm" variant="outline" disabled={syncingThis} onClick={() => handleSync(sub)}>
                        <RefreshCw className={cn("h-3.5 w-3.5 mr-1", syncingThis && "animate-spin")} />
                        {t("billing_invoices_table.refresh_status")}
                    </Button>
                )}
                {isExpired && (
                    <a href="/manage/plans">
                        <Button size="sm" variant="default">
                            {t("billing_invoices_table.re_subscribe")}
                        </Button>
                    </a>
                )}
                {canResume && (
                    <Button size="sm" variant="default" disabled={resumingThis} onClick={() => handleResume(sub)}>
                        {resumingThis ? (
                            <RefreshCw className="h-3.5 w-3.5 animate-spin mr-1" />
                        ) : (
                            <RotateCcw className="h-3.5 w-3.5 mr-1" />
                        )}
                        {t("billing_invoices_table.resume")}
                    </Button>
                )}

                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="ghost" className="h-8 w-8 p-0">
                            <span className="sr-only">{t("billing_invoices_table.open_menu")}</span>
                            <MoreHorizontal className="h-4 w-4" />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-48">
                        <DropdownMenuLabel>{t("billing_invoices_table.col_actions")}</DropdownMenuLabel>

                        <DropdownMenuItem onClick={() => handleShowInvoices(sub)}>
                            <FileText className="mr-2 h-4 w-4 text-indigo-600" />
                            {t("billing_invoices_table.show_invoices")}
                        </DropdownMenuItem>

                        {canChangePlan && (
                            <DropdownMenuItem onClick={() => setChangePlanSub(sub)}>
                                <LayoutGrid className="mr-2 h-4 w-4 text-violet-600" />
                                {t("billing_invoices_table.change_plan")}
                            </DropdownMenuItem>
                        )}

                        {isPastDue && (
                            <DropdownMenuItem onClick={handleOpenPortal}>
                                <ExternalLink className="mr-2 h-4 w-4 text-orange-600" />
                                {t("billing_invoices_table.billing_portal")}
                            </DropdownMenuItem>
                        )}

                        <DropdownMenuSeparator />

                        <DropdownMenuItem onClick={() => handleSync(sub)} disabled={syncingThis}>
                            <RefreshCw className={cn("mr-2 h-4 w-4 text-green-600", syncingThis && "animate-spin")} />
                            {syncingThis ? t("billing_invoices_table.syncing") : t("billing_invoices_table.refresh_status")}
                        </DropdownMenuItem>

                        <DropdownMenuItem>
                            <LifeBuoy className="mr-2 h-4 w-4 text-blue-600" />
                            {t("billing_invoices_table.contact_support")}
                        </DropdownMenuItem>

                        {canCancel && (
                            <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                    disabled={cancelingThis}
                                    className="text-destructive focus:text-destructive focus:bg-destructive/10"
                                    onClick={() => setCancelConfirmSub(sub)}
                                >
                                    <XCircle className="mr-2 h-4 w-4" />
                                    {cancelingThis ? t("billing_invoices_table.cancelling") : t("billing_invoices_table.cancel_subscription")}
                                </DropdownMenuItem>
                            </>
                        )}
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>
        );
    };

    const renderStatus = (sub: Subscription) => (
        <div className="flex items-center gap-2">
            <StatusBadge subscription={sub} />
            <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6 shrink-0 text-muted-foreground hover:text-foreground"
                title={t("billing_invoices_table.refresh_status")}
                disabled={activeSyncId === sub.id}
                onClick={() => handleSync(sub)}
            >
                <RefreshCw className={cn("h-3.5 w-3.5", activeSyncId === sub.id && "animate-spin")} />
            </Button>
        </div>
    );

    return (
        <>
            <Card className="border border-zinc-200 shadow-sm">
                <CardHeader className="flex flex-row justify-between items-center">
                    <CardTitle className="flex items-center gap-2">
                        <Receipt className="h-5 w-5 text-zinc-700" />
                        {t("billing_invoices_table.title")}
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    {subscriptions.length > 0 ? (
                        <>
                            {/* Desktop/wide: a real table. KAN-116 (round 14): below lg this table
                                stops rendering at all (see the stacked-card layout further down) —
                                the earlier fix (tighter padding, a shorter status pill) still left
                                this too wide for a 935px card regardless of padding. */}
                            <div className="hidden lg:block">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead className="px-3">{t("billing_invoices_table.col_plan")}</TableHead>
                                            <TableHead className="px-3">{t("billing_invoices_table.col_started")}</TableHead>
                                            <TableHead className="px-3">{t("billing_invoices_table.col_price")}</TableHead>
                                            <TableHead className="px-3">{t("billing_invoices_table.col_status")}</TableHead>
                                            <TableHead className="px-3">{t("billing_invoices_table.col_actions")}</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {subscriptions.map((sub) => {
                                            const isCancelled = isCanceledWithFutureAccess(sub);

                                            return (
                                                <React.Fragment key={sub.id}>
                                                    <TableRow className={cn(isCancelled && "bg-amber-50/50")}>
                                                        <TableCell className="px-3 font-medium">
                                                            {sub.pack?.name}
                                                            <span className="text-xs text-muted-foreground ml-1">
                                                                ({sub.pack?.pricingType})
                                                            </span>
                                                        </TableCell>
                                                        <TableCell className="px-3 text-sm text-muted-foreground whitespace-nowrap">
                                                            {sub.getStartDate(i18n.language)}
                                                            {sub.getCurrentPeriod(i18n.language) && (
                                                                <span className="block text-xs mt-0.5">
                                                                    {t("billing_invoices_table.current_period_detail", sub.getCurrentPeriod(i18n.language)!)}
                                                                </span>
                                                            )}
                                                        </TableCell>
                                                        <TableCell className="px-3 text-sm whitespace-nowrap">
                                                            {sub.pack?.price} {sub.pack?.currency}
                                                        </TableCell>
                                                        <TableCell className="px-3">{renderStatus(sub)}</TableCell>
                                                        <TableCell className="px-3">{renderActions(sub)}</TableCell>
                                                    </TableRow>

                                                    {/* Warning banner for canceled subscriptions with future access */}
                                                    {isCancelled && (
                                                        <TableRow className="bg-amber-50 hover:bg-amber-50">
                                                            <TableCell colSpan={5} className="py-2 px-4">
                                                                <p className="text-amber-700 text-sm">
                                                                    {t("billing_invoices_table.cancelled_banner_prefix")}{" "}
                                                                    <strong>{sub.getEndDate(i18n.language)}</strong>.
                                                                    {" "}{t("billing_invoices_table.cancelled_banner_suffix")}
                                                                </p>
                                                            </TableCell>
                                                        </TableRow>
                                                    )}
                                                </React.Fragment>
                                            );
                                        })}
                                    </TableBody>
                                </Table>
                            </div>

                            {/* Narrow: stacked cards, one per subscription — Plan/Started/Price/Status
                                all fit the card's own width since nothing has to share a row with
                                anything else, and Actions is a normal block-level row, never clipped
                                or pushed off-screen. */}
                            <div className="lg:hidden space-y-3">
                                {subscriptions.map((sub) => {
                                    const isCancelled = isCanceledWithFutureAccess(sub);

                                    return (
                                        <div
                                            key={sub.id}
                                            className={cn(
                                                "rounded-lg border border-zinc-200 p-4 space-y-3",
                                                isCancelled && "bg-amber-50/50 border-amber-200"
                                            )}
                                        >
                                            <div className="flex items-start justify-between gap-3">
                                                <div>
                                                    <p className="font-medium">
                                                        {sub.pack?.name}
                                                        <span className="text-xs text-muted-foreground ml-1">
                                                            ({sub.pack?.pricingType})
                                                        </span>
                                                    </p>
                                                    <p className="text-sm text-muted-foreground mt-0.5">
                                                        {t("billing_invoices_table.col_started")}: {sub.getStartDate(i18n.language)}
                                                        {" · "}
                                                        {sub.pack?.price} {sub.pack?.currency}
                                                    </p>
                                                    {sub.getCurrentPeriod(i18n.language) && (
                                                        <p className="text-xs text-muted-foreground mt-0.5">
                                                            {t("billing_invoices_table.current_period_detail", sub.getCurrentPeriod(i18n.language)!)}
                                                        </p>
                                                    )}
                                                </div>
                                                {renderStatus(sub)}
                                            </div>

                                            {isCancelled && (
                                                <p className="text-amber-700 text-sm">
                                                    {t("billing_invoices_table.cancelled_banner_prefix")}{" "}
                                                    <strong>{sub.getEndDate(i18n.language)}</strong>.
                                                    {" "}{t("billing_invoices_table.cancelled_banner_suffix")}
                                                </p>
                                            )}

                                            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-border">
                                                {renderActions(sub)}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </>
                    ) : (
                        <p className="text-zinc-500 text-sm">{t("billing_invoices_table.empty")}</p>
                    )}
                </CardContent>
            </Card>

            {/* Cancel confirmation dialog */}
            <AlertDialog
                open={!!cancelConfirmSub}
                onOpenChange={(open) => !open && setCancelConfirmSub(null)}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>{t("billing_invoices_table.cancel_dialog.title")}</AlertDialogTitle>
                        <AlertDialogDescription>
                            {t("billing_invoices_table.cancel_dialog.description_prefix")}{" "}
                            <strong>
                                {cancelConfirmSub?.getRenewalDate(i18n.language) ?? t("billing_invoices_table.cancel_dialog.end_of_billing_period")}
                            </strong>
                            . {t("billing_invoices_table.cancelled_banner_suffix")}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>{t("billing_invoices_table.cancel_dialog.keep_subscription")}</AlertDialogCancel>
                        <AlertDialogAction
                            className="bg-destructive hover:bg-destructive/90 text-white"
                            onClick={handleCancelConfirm}
                        >
                            {t("billing_invoices_table.cancel_dialog.confirm")}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            {/* Change Plan modal */}
            <ChangePlanModal
                open={!!changePlanSub}
                onOpenChange={(open) => !open && setChangePlanSub(null)}
                subscription={changePlanSub}
            />

            {/* Invoices sheet */}
            <SubscriptionInvoicesSheet
                open={invoiceSheetOpen}
                onOpenChange={setInvoiceSheetOpen}
                subscription={selectedSubscription}
            />
        </>
    );
}
