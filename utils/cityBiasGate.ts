// KAN-90: for countries with a free-text city field (no bundled lat/lng, unlike Andorra's
// dropdown), the address search must not fire unbiased while a typed city hasn't resolved to
// coordinates yet — doing so reproduced the bug where "10 Rue de Rivoli, Paris" only surfaced
// a same-named-street match from an unrelated town, because the request raced ahead of the
// city geocode and went out with no bias at all.

export function isCityBiasPending(
    hasBundledCities: boolean,
    typedCity: string,
    cityCoords: unknown,
): boolean {
    if (hasBundledCities) return false; // e.g. Andorra's dropdown already supplies lat/lng
    return typedCity.trim().length > 0 && !cityCoords;
}
