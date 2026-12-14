import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeSearchText, tileMatchesQuery } from "./searchTiles.ts";

const staffTileText = "Staff The people who work here staff, employees, waiters, chefs, hire, roles, add staff";

test("single-word query still matches (unchanged behavior)", () => {
    assert.equal(tileMatchesQuery(staffTileText, "staff"), true);
});

test("multi-word query requires every word to be present (AND, not substring)", () => {
    assert.equal(tileMatchesQuery(staffTileText, "add staff"), true);
});

test("multi-word query fails when one word is missing", () => {
    assert.equal(tileMatchesQuery(staffTileText, "add kitchen"), false);
});

test("word order doesn't matter", () => {
    assert.equal(tileMatchesQuery(staffTileText, "staff add"), true);
});

test("matching is case-insensitive", () => {
    assert.equal(tileMatchesQuery(staffTileText, "ADD STAFF"), true);
});

test("matching ignores accents", () => {
    assert.equal(tileMatchesQuery("Menú food drinks precios", "menu precios"), true);
    assert.equal(normalizeSearchText("Menú"), "menu");
});

test("empty query matches everything", () => {
    assert.equal(tileMatchesQuery(staffTileText, "   "), true);
});

test("extra whitespace between words is tolerated", () => {
    assert.equal(tileMatchesQuery(staffTileText, "add   staff"), true);
});
