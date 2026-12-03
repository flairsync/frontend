import { test } from "node:test";
import assert from "node:assert/strict";
import { getBusinessesScalingNote } from "./businessesScalingNote.ts";

// KAN-84: pricing cards showed "{{includedBusinesses}} included" right next to a
// separate "{{maxBusinesses}} businesses" feature-list line, which read as
// contradictory — they're unrelated facts in the pricing model. This is the one
// combined line meant to replace that, or null when there's nothing to add.
const makePack = (overrides: Partial<{ maxBusinesses: number; includedBusinesses: number; extraBusinessPrice: number }> = {}) => ({
    maxBusinesses: overrides.maxBusinesses ?? 5,
    includedBusinesses: overrides.includedBusinesses ?? 2,
    extraBusinessPrice: overrides.extraBusinessPrice ?? 11.99,
    currency: "EUR",
});

const fakeT = (key: string, opts?: Record<string, unknown>) => `${key}:${JSON.stringify(opts)}`;

test("produces a combined note when there's a real gap between included and max", () => {
    const note = getBusinessesScalingNote(makePack(), fakeT, "en-US");
    assert.ok(note);
    assert.match(note!, /businesses_summary_included_up_to/);
    assert.match(note!, /"count":2/);
    assert.match(note!, /"max":5/);
});

test("returns null for an unlimited plan (maxBusinesses === -1)", () => {
    const note = getBusinessesScalingNote(makePack({ maxBusinesses: -1 }), fakeT, "en-US");
    assert.equal(note, null);
});

test("returns null when there's no per-extra price (flat, no scaling story to explain)", () => {
    const note = getBusinessesScalingNote(makePack({ extraBusinessPrice: 0 }), fakeT, "en-US");
    assert.equal(note, null);
});

test("returns null when included already equals max (nothing extra to add)", () => {
    const note = getBusinessesScalingNote(makePack({ includedBusinesses: 5, maxBusinesses: 5 }), fakeT, "en-US");
    assert.equal(note, null);
});

test("accepts a custom key prefix for callers outside the management i18n namespace", () => {
    const note = getBusinessesScalingNote(makePack(), fakeT, "en-US", "management:plans_page.");
    assert.match(note!, /^management:plans_page\.businesses_summary_included_up_to:/);
});
