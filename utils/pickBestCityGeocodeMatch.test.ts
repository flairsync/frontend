import { test } from "node:test";
import assert from "node:assert/strict";
import { pickBestCityGeocodeMatch } from "./pickBestCityGeocodeMatch.ts";

// KAN-90: recorded shape of a Radar /v1/geocode/forward response for
// {query:"Paris, France", layers:"locality,place"} — a 'place' hit (a smaller place near Paris)
// outranked the real Paris locality.
test("prefers the locality result matching the typed city over an earlier place hit", () => {
    const candidates = [
        { city: "Le Bourget", layer: "place" },
        { city: "Paris", layer: "locality" },
    ];
    const result = pickBestCityGeocodeMatch(candidates, "Paris");
    assert.deepEqual(result, { city: "Paris", layer: "locality" });
});

test("falls back to any locality result when none match the typed city by name", () => {
    const candidates = [
        { city: "Le Bourget", layer: "place" },
        { city: "Paris 1er Arrondissement", layer: "locality" },
    ];
    const result = pickBestCityGeocodeMatch(candidates, "Paris");
    assert.deepEqual(result, { city: "Paris 1er Arrondissement", layer: "locality" });
});

test("falls back to a name match when no locality layer result exists", () => {
    const candidates = [
        { city: "Le Bourget", layer: "place" },
        { city: "Paris", layer: "place" },
    ];
    const result = pickBestCityGeocodeMatch(candidates, "Paris");
    assert.deepEqual(result, { city: "Paris", layer: "place" });
});

test("falls back to the first candidate when nothing matches", () => {
    const candidates = [{ city: "Le Bourget", layer: "place" }];
    const result = pickBestCityGeocodeMatch(candidates, "Paris");
    assert.deepEqual(result, { city: "Le Bourget", layer: "place" });
});

test("returns undefined for an empty or missing candidate list", () => {
    assert.equal(pickBestCityGeocodeMatch([], "Paris"), undefined);
    assert.equal(pickBestCityGeocodeMatch(undefined, "Paris"), undefined);
});
