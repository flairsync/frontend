import React, { useEffect, useState } from 'react';
import { usePageContext } from 'vike-react/usePageContext';
import { useTranslation } from 'react-i18next';
import { Loader2 } from 'lucide-react';
import { setTableCookie } from '@/utils/cookies';
import { fetchDiscoveryTablesApiCall } from '@/features/discovery/discovery.api';

// Landing target for a scanned table QR code (/tbl/{businessId}/{tableId}). Stashes
// the table in a cookie (DinerModeStore's scannedTableId is hydrated from it once
// the diner Layout mounts) and sends the customer straight to the menu — a full
// navigation, not client-side routing, so the diner Layout always remounts fresh.
export default function ScannedTablePage() {
    const { t } = useTranslation('diner');
    const pageContext = usePageContext();
    const businessId = pageContext.routeParams?.businessId as string;
    const tableId = pageContext.routeParams?.tableId as string;
    // Signed proof this table's own QR/link was what was actually opened — see
    // qr-code.service.ts (issues it) and utils/cookies.ts (why it's optional here).
    const qrToken = pageContext.urlParsed.search.qt;

    // A bare tableId typed/guessed/left over from before this table existed
    // (KAN-95) would otherwise sail straight to the menu and only fail once the
    // guest tries to order, with a confusing "tableId must be a UUID" — so the
    // table is checked against the business's real table list before redirecting.
    const [tableStatus, setTableStatus] = useState<'checking' | 'valid' | 'not_found'>(
        businessId && tableId ? 'checking' : 'not_found',
    );

    useEffect(() => {
        if (!businessId || !tableId) return;
        let cancelled = false;
        (async () => {
            try {
                const data = await fetchDiscoveryTablesApiCall(businessId);
                const floors: any[] = data?.layouts ?? data ?? [];
                const exists = floors.some((floor) =>
                    (floor?.tables ?? []).some((table: any) => table?.id === tableId),
                );
                if (cancelled) return;
                setTableStatus(exists ? 'valid' : 'not_found');
            } catch {
                // Can't confirm either way (network hiccup) — don't strand the guest
                // behind a false "not found"; let them through to the menu instead.
                if (!cancelled) setTableStatus('valid');
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [businessId, tableId]);

    useEffect(() => {
        if (tableStatus !== 'valid') return;
        setTableCookie(businessId, tableId, qrToken);
        window.location.replace(`/diner/${businessId}/menu`);
    }, [tableStatus, businessId, tableId, qrToken]);

    // A damaged/truncated QR code or hand-typed URL can land here with a
    // missing param — show the diner something instead of a dead blank page.
    if (!businessId || !tableId || tableStatus === 'not_found') {
        return (
            <div className="h-dvh w-screen flex flex-col items-center justify-center bg-background text-foreground gap-2 px-6 text-center">
                <h1 className="text-xl font-bold">{t('errors.invalid_link.title')}</h1>
                <p className="text-muted-foreground max-w-sm">
                    {!businessId || !tableId
                        ? t('errors.invalid_link.description')
                        : t('errors.table_not_found.description')}
                </p>
                <a href="/" className="text-primary underline text-sm mt-2">
                    {t('errors.invalid_link.home_link')}
                </a>
            </div>
        );
    }

    if (tableStatus === 'checking') {
        return (
            <div className="h-dvh w-screen flex items-center justify-center bg-background">
                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            </div>
        );
    }

    return null;
}
