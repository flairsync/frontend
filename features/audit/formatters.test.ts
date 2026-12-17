import { test } from "node:test";
import assert from "node:assert/strict";
import { formatFieldName, renderAuditValue, getVisibleChangeEntries } from "./formatters.ts";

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

// Settings > "View change history" showed the raw language code ("es -> en") for
// receiptLanguage/receiptSecondaryLanguage instead of a readable name, and showed a
// "changed" row for fields whose value hadn't actually changed once normalized (e.g.
// "500 -> 500" for maxOrderDistanceMeters, the same string/number drift covered above).
const fakeT = (key: string, opts?: { defaultValue?: string }) => {
    const names: Record<string, string> = {
        "audit_logs_page.values.languages.en": "English",
        "audit_logs_page.values.languages.es": "Spanish",
    };
    return names[key] ?? opts?.defaultValue ?? key;
};

test("renderAuditValue: resolves a receiptLanguage/receiptSecondaryLanguage code to its name when a translator is given", () => {
    assert.equal(renderAuditValue("es", "receiptLanguage", fakeT as any), "Spanish");
    assert.equal(renderAuditValue("en", "receiptSecondaryLanguage", fakeT as any), "English");
});

test("renderAuditValue: falls back to the raw code when the translator has no name for it", () => {
    assert.equal(renderAuditValue("xx", "receiptLanguage", fakeT as any), "xx");
});

test("renderAuditValue: same value normalizes identically on both sides, letting a caller hide the no-op row", () => {
    assert.equal(
        renderAuditValue("500.00", "maxOrderDistanceMeters"),
        renderAuditValue(500, "maxOrderDistanceMeters"),
    );
    assert.equal(
        renderAuditValue("es", "receiptLanguage", fakeT as any),
        renderAuditValue("es", "receiptLanguage", fakeT as any),
    );
});

test("getVisibleChangeEntries: drops a row whose old/new normalize to the same value (decimal-column string vs number)", () => {
    const entries = getVisibleChangeEntries({
        maxOrderDistanceMeters: { old: "500.00", new: 500 },
    });
    assert.deepEqual(entries, []);
});

test("getVisibleChangeEntries: keeps a row whose old/new genuinely differ once normalized", () => {
    const entries = getVisibleChangeEntries({
        maxOrderDistanceMeters: { old: "500.00", new: 750 },
    });
    assert.deepEqual(entries, [["maxOrderDistanceMeters", { old: "500.00", new: 750 }]]);
});

test("getVisibleChangeEntries: keeps a changed row alongside a dropped no-op one", () => {
    const entries = getVisibleChangeEntries({
        maxOrderDistanceMeters: { old: "500.00", new: 500 },
        status: { old: "created", new: "accepted" },
    });
    assert.deepEqual(entries, [["status", { old: "created", new: "accepted" }]]);
});

test("getVisibleChangeEntries: returns an empty list for null changes", () => {
    assert.deepEqual(getVisibleChangeEntries(null), []);
});
