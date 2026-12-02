import { test } from "node:test";
import assert from "node:assert/strict";
import { formatDate } from "./formatDate.ts";

// Use a fixed UTC date/time well inside the day in every timezone this CI could run in,
// so the assertions don't flake depending on the runner's local timezone.
const SAMPLE = "2027-07-12T12:00:00.000Z";

test("formats with the default medium date style in English", () => {
    assert.equal(formatDate(SAMPLE, "en-US"), "Jul 12, 2027");
});

test("same input renders identically regardless of locale passed for the date itself (just localized month names)", () => {
    assert.equal(formatDate(SAMPLE, "es-ES"), "12 jul 2027");
    assert.equal(formatDate(SAMPLE, "fr-FR"), "12 juil. 2027");
});

test("accepts a Date instance, not just a string", () => {
    assert.equal(formatDate(new Date(SAMPLE), "en-US"), "Jul 12, 2027");
});

test("accepts a numeric timestamp", () => {
    assert.equal(formatDate(new Date(SAMPLE).getTime(), "en-US"), "Jul 12, 2027");
});

test("null, undefined and empty string all produce an empty string, not 'Invalid Date'", () => {
    assert.equal(formatDate(null, "en-US"), "");
    assert.equal(formatDate(undefined, "en-US"), "");
    assert.equal(formatDate("", "en-US"), "");
});

test("an unparseable string produces an empty string, not 'Invalid Date'", () => {
    assert.equal(formatDate("not a date", "en-US"), "");
});

test("custom Intl.DateTimeFormat options override the default dateStyle", () => {
    assert.equal(formatDate(SAMPLE, "en-US", { dateStyle: "long" }), "July 12, 2027");
});
