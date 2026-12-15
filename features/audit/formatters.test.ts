import { test } from "node:test";
import assert from "node:assert/strict";
import { formatFieldName, renderAuditValue } from "./formatters.ts";

// Settings > "View change history" showed raw field keys/IDs (e.g. "COUNTRY ID 211 -> 6",
// "MAX ORDER DISTANCE METERS 500.00 -> 500") because countryId had no label and no id->name
// resolution, and a decimal-column value round-trips through Postgres as a string
// ("500.00") while the DTO's value is a number (500) — same value, two JS types, rendered
// differently side by side.

test("formatFieldName: countryId and maxOrderDistanceMeters fall back to a readable label without a translator", () => {
    assert.equal(formatFieldName("countryId"), "Country Id");
    assert.equal(formatFieldName("maxOrderDistanceMeters"), "Max Order Distance Meters");
});

test("renderAuditValue: resolves a countryId to its name when a lookup map is given", () => {
    const countryNameById = { 211: "Andorra", 6: "Spain" };
    assert.equal(renderAuditValue(211, "countryId", undefined, countryNameById), "Andorra");
    assert.equal(renderAuditValue(6, "countryId", undefined, countryNameById), "Spain");
});

test("renderAuditValue: falls back to the raw id when it isn't in the lookup map", () => {
    const countryNameById = { 6: "Spain" };
    assert.equal(renderAuditValue(999, "countryId", undefined, countryNameById), "999");
});

test("renderAuditValue: falls back to the raw id when no lookup map is given at all", () => {
    assert.equal(renderAuditValue(211, "countryId"), "211");
});

test("renderAuditValue: a decimal-column string and its numeric DTO counterpart render identically", () => {
    assert.equal(
        renderAuditValue("500.00", "maxOrderDistanceMeters"),
        renderAuditValue(500, "maxOrderDistanceMeters"),
    );
    assert.equal(renderAuditValue("500.00", "maxOrderDistanceMeters"), "500");
});

test("renderAuditValue: a non-integer numeric string still normalizes consistently", () => {
    assert.equal(renderAuditValue("12.50", "status"), "12.5");
    assert.equal(renderAuditValue(12.5, "status"), "12.5");
});

test("renderAuditValue: a non-numeric string is left untouched", () => {
    assert.equal(renderAuditValue("es", "receiptLanguage"), "es");
    assert.equal(renderAuditValue("", "receiptLanguage"), '""');
});
