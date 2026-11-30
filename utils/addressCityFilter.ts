// KAN-90: Radar's `near` param is only a proximity *bias* for ranking autocomplete results,
// not a hard filter — in a large country like France it still let results from other towns
// outrank/appear alongside the right one (e.g. "10 Rue de Rivoli" with city "Paris" surfacing
// only a match in Elne, 66200). This filters the already-fetched results down to the typed
// city (case/diacritic-insensitive) whenever at least one match exists, and falls back to the
// unfiltered list rather than showing nothing if the city name doesn't line up with how Radar
// labels it (e.g. a borough vs. the parent city name).

export function normalizeCityName(value: string): string {
    return value
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .trim()
        .toLowerCase();
}

export interface AddressWithCity {
    city?: string | null;
    postalCode?: string | null;
}

// KAN-90: Paris addresses can come back from Radar labeled with an arrondissement
// ("Paris 1er Arrondissement") rather than the bare city name typed by the owner, which made
// every genuine Paris result fail the exact-match check too — leaving zero matches, which
// triggered the "fall back to everything" path below and let an unrelated town's address
// (e.g. "95530 La Frette-sur-Seine") slip through disguised as a Paris result. Matching on the
// postal code's 750xx prefix (Paris's department code) catches these without a per-city list.
const PARIS_POSTAL_CODE = /^750\d\d$/;

function isCityMatch(address: AddressWithCity, normalizedCity: string): boolean {
    if (address.city) {
        const normalizedAddressCity = normalizeCityName(address.city);
        if (normalizedAddressCity === normalizedCity) return true;
        if (normalizedAddressCity.startsWith(`${normalizedCity} `)) return true; // "Paris 1er Arrondissement"
    }
    if (normalizedCity === "paris" && address.postalCode && PARIS_POSTAL_CODE.test(address.postalCode)) {
        return true;
    }
    return false;
}

export function filterAddressesByCity<T extends AddressWithCity>(
    addresses: T[],
    city: string | undefined,
): T[] {
    if (!city) return addresses;
    const normalizedCity = normalizeCityName(city);
    const cityMatches = addresses.filter((a) => isCityMatch(a, normalizedCity));
    return cityMatches.length > 0 ? cityMatches : addresses;
}
