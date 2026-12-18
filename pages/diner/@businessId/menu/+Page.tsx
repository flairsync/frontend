import React from 'react';
import { usePageContext } from 'vike-react/usePageContext';
import { useConfig } from 'vike-react/useConfig';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useDiscoveryMenu, useDiscoveryProfile } from '@/features/discovery/useDiscovery';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import DinerMenuTab from '@/components/diner-mode/DinerMenuTab';

export default function DinerMenuPage() {
    const { t } = useTranslation('diner');
    const pageContext = usePageContext();
    const businessId = pageContext.routeParams?.businessId as string;

    const { data: profile } = useDiscoveryProfile(businessId);
    const { data: menu, isLoading, error, refetch } = useDiscoveryMenu(businessId);

    // KAN-122: the tab title was a bare "FlairSync" regardless of which business's
    // menu is open — not useful with several diner tabs open at once. Falls back to
    // the generic title while the profile is still loading.
    const config = useConfig();
    if (profile?.name) {
        config({ title: t('menu_page.tab_title', { business: profile.name }) });
    }

    // KAN-142: a visually-hidden H1 — the design has no visible page title here, but
    // screen-reader users still need one landmark heading per page to navigate by.
    const pageHeading = (
        <h1 className="sr-only">{profile?.name || t('menu_page.page_heading_fallback')}</h1>
    );

    if (isLoading) {
        return (
            <>
                {pageHeading}
                <div className="flex-1 p-4 space-y-3">
                    <Skeleton className="h-9 w-full rounded-full" />
                    {[1, 2, 3, 4, 5].map((i) => (
                        <Skeleton key={i} className="h-24 w-full rounded-2xl" />
                    ))}
                </div>
            </>
        );
    }

    if (error || !menu) {
        return (
            <>
                {pageHeading}
                <div className="flex items-center justify-center flex-1 px-6">
                    <Alert className="rounded-3xl max-w-sm">
                        <AlertCircle className="h-5 w-5" />
                        <AlertTitle>{t('menu_page.unavailable_title')}</AlertTitle>
                        <AlertDescription>{t('menu_page.unavailable_description')}</AlertDescription>
                        <Button
                            variant="outline"
                            className="mt-3 w-full rounded-xl gap-2"
                            onClick={() => refetch()}
                        >
                            <RefreshCw className="w-4 h-4" />
                            {t('menu_page.retry')}
                        </Button>
                    </Alert>
                </div>
            </>
        );
    }

    // allowOrders is the master switch for all guest ordering (see
    // DiscoveryController.createOrder) — allowTableOrdering only narrows it
    // further, so checking it alone let the cart/add-sheet show even with
    // ordering off entirely, only to fail at "Place order" (KAN-92).
    // KAN-154: a locked (over plan limit) business is rejected server-side
    // regardless of allowOrders.
    const canOrder = (profile?.allowOrders && profile?.allowTableOrdering && !profile?.isLocked) ?? false;

    return (
        <>
            {pageHeading}
            <DinerMenuTab menu={menu} canOrder={canOrder} currency={profile?.currency || 'EUR'} />
        </>
    );
}
