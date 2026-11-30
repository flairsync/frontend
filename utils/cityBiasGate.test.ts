import { test } from "node:test";
import assert from "node:assert/strict";
import { isCityBiasPending } from "./cityBiasGate.ts";

test("pending while a free-text city is typed but not yet geocoded", () => {
    assert.equal(isCityBiasPending(false, "Paris", undefined), true);
});

test("not pending once the city has resolved to coordinates", () => {
    assert.equal(isCityBiasPending(false, "Paris", { lat: 48.8566, lng: 2.3522 }), false);
});

test("not pending with no city typed at all", () => {
    assert.equal(isCityBiasPending(false, "", undefined), false);
    assert.equal(isCityBiasPending(false, "   ", undefined), false);
});

test("never pending for countries with a bundled city dropdown (e.g. Andorra)", () => {
    assert.equal(isCityBiasPending(true, "Andorra la Vella", undefined), false);
});
