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
