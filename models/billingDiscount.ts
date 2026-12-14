// KAN pricing-page bug: the quarterly/yearly billing toggle showed a static
// "(10% off)" / "(17% off)" label (public/locales/*/landing.json) that had
// drifted from the packs' real prices — e.g. quarterly Pro is actually 25%
// off its monthly price, not 10%. A single global percentage on the toggle
// can't be correct for three plans with three different real discounts, so
// instead of hand-fixing a number we don't know is still right tomorrow,
// this computes each pack's real discount from its own price data — one
// source of truth for both the price shown and the discount claimed about it.
//
// Plain function (not a SubscriptionPack method) so it can be unit-tested
// directly: SubscriptionPack.ts also declares a TypeScript `enum`, which
// Node's built-in strip-only TS loader (used by this project's `node --test`)
// can't import at all. Mirrors the getBusinessesScalingNote.ts pattern.
export function getBillingDiscountPercent(
    periodPrice: number,
    periodMonths: number,
    monthlyPrice: number
): number | null {
    if (monthlyPrice <= 0 || periodMonths <= 1) return null;
    const monthlyEquivalent = periodPrice / periodMonths;
    const discount = 1 - monthlyEquivalent / monthlyPrice;
    if (discount <= 0) return null;
    return Math.round(discount * 100);
}
