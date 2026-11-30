import { normalizeCityName } from "./addressCityFilter.ts";

// KAN-90: forward-geocoding a typed city (e.g. "Paris, France") with layers=['locality','place']
// previously just took res.addresses[0] — Radar doesn't always rank the locality whose name
// matches the typed city first, and a 'place' layer hit (a smaller place inside or near the
// city) could outrank it, landing the bias point ~15km from the real city centre. This picks,
// in order: the locality result whose city name matches what was typed, any locality result,
// any result whose city name matches, then falls back to the first result rather than finding
// nothing.

export interface GeocodeMatchCandidate {
    city?: string | null;
    layer?: string | null;
}

export function pickBestCityGeocodeMatch<T extends GeocodeMatchCandidate>(
    candidates: T[] | undefined,
    typedCity: string,
): T | undefined {
    if (!candidates || candidates.length === 0) return undefined;
    const normalizedTyped = normalizeCityName(typedCity);
    const isNameMatch = (c: T) => !!c.city && normalizeCityName(c.city) === normalizedTyped;
    const isLocality = (c: T) => c.layer === "locality";

    return (
        candidates.find((c) => isLocality(c) && isNameMatch(c)) ??
        candidates.find(isLocality) ??
        candidates.find(isNameMatch) ??
        candidates[0]
    );
}
