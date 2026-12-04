import { test } from "node:test";
import assert from "node:assert/strict";
import { formatOrderTimestamp, formatTime } from "./dateUtils.ts";

// KAN-131: the owner Orders list showed only a clock time for every order, including ones
// from previous days, with nothing to tell them apart from today's. formatOrderTimestamp
// adds a date whenever the order isn't from today.
test("formatOrderTimestamp returns a bare time for an order from today", () => {
    const now = new Date();
    assert.strictEqual(formatOrderTimestamp(now), formatTime(now));
});

test("formatOrderTimestamp prefixes the date for an order from a previous day", () => {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const result = formatOrderTimestamp(yesterday);
    assert.notStrictEqual(result, formatTime(yesterday));
    assert.ok(result.includes(formatTime(yesterday)), "still contains the clock time");
});

test("formatOrderTimestamp includes the year for an order from a previous year", () => {
    const lastYear = new Date();
    lastYear.setFullYear(lastYear.getFullYear() - 1);
    const result = formatOrderTimestamp(lastYear);
    assert.ok(result.includes(String(lastYear.getFullYear())), `expected year in "${result}"`);
});

test("formatOrderTimestamp returns empty string for a missing date", () => {
    assert.strictEqual(formatOrderTimestamp(null), "");
    assert.strictEqual(formatOrderTimestamp(undefined), "");
});
