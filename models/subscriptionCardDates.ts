import { formatDate, type FormatDateInput } from "../lib/formatDate.ts";

// KAN-125: the Billing card showed "Started" (the subscription's true original start,
// which never moves) right next to "Renews" (the current billing cycle's end) with
// nothing telling them apart — for a yearly plan that started mid-cycle (trial, plan
// change, proration) this reads like a renewal weeks later instead of a year later.
// Keep the two dates formatted independently here — never derive one from the other —
// and label the first "Customer since" so the pairing with "Renews" reads correctly.
export function getCustomerSinceLabel(startedAt: FormatDateInput, locale?: string): string | null {
    return startedAt ? formatDate(startedAt, locale) : null;
}

export function getRenewsLabel(renewsAt: FormatDateInput, locale?: string): string | null {
    return renewsAt ? formatDate(renewsAt, locale) : null;
}

// KAN-125: "Current period" must show the payment provider's own billing-cycle bounds
// (Paddle's currentBillingPeriod), never a value derived client-side from renewsAt — so
// this returns null unless both bounds actually came back from the API.
export function getCurrentPeriodLabel(
    currentPeriodStart: FormatDateInput,
    currentPeriodEnd: FormatDateInput,
    locale?: string
): { start: string; end: string } | null {
    if (!currentPeriodStart || !currentPeriodEnd) return null;
    return {
        start: formatDate(currentPeriodStart, locale),
        end: formatDate(currentPeriodEnd, locale),
    };
}

// KAN-125 (QA round 35): Billing/Current Plan/Overview all said "Renews on {date}" even
// when isAutoRenew was false, because every "will this renew" check branched on status
// (=== CANCELED) instead of isAutoRenew — a cancel-at-period-end subscription stays
// ACTIVE right up until the period ends, so it fell through those checks. Callers should
// show this once isAutoRenew is false, regardless of status: endsAt once a cancellation
// is actually scheduled, otherwise the current period's end (renewsAt), since that's when
// access actually stops.
export function getEffectiveEndDateLabel(
    endsAt: FormatDateInput,
    renewsAt: FormatDateInput,
    locale?: string
): string | null {
    const date = endsAt ?? renewsAt;
    return date ? formatDate(date, locale) : null;
}
