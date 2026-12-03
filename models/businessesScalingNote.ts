import { formatCurrency } from "../lib/formatCurrency.ts";

// KAN-84: pricing cards showed "{{includedBusinesses}} included" right next to a
// separate "{{maxBusinesses}} businesses" feature-list line, which read as
// contradictory — they're unrelated facts in the pricing model (how much of the base
// price is bundled vs. the hard cap you can pay up to add more), shown with nothing
// connecting them. This is the one combined line explaining the relationship, or null
// when there's nothing to explain (unlimited, or no per-extra pricing/no gap between
// included and max) — in that case the plain max-businesses feature-list line already
// says everything there is to say.
//
// Plain function (not a SubscriptionPack method) so it can be unit-tested directly:
// SubscriptionPack.ts also declares a TypeScript `enum`, which Node's built-in
// strip-only TS loader (used by this project's `node --test`) can't import at all.
export function getBusinessesScalingNote(
    pack: { maxBusinesses: number; includedBusinesses: number; extraBusinessPrice: number; currency: string },
    t: (key: string, opts?: Record<string, unknown>) => string,
    locale?: string,
    keyPrefix: string = "plans_page."
): string | null {
    if (pack.maxBusinesses === -1) return null;
    if (pack.extraBusinessPrice <= 0 || pack.includedBusinesses >= pack.maxBusinesses) return null;
    return t(`${keyPrefix}businesses_summary_included_up_to`, {
        count: pack.includedBusinesses,
        max: pack.maxBusinesses,
        price: formatCurrency(pack.extraBusinessPrice, pack.currency, locale),
    });
}
