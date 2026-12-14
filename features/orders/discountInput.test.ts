import { test } from "node:test";
import assert from "node:assert/strict";
import { parseDiscountInput } from "./discountInput.ts";

test("empty input is the explicit remove-discount value, not invalid", () => {
    assert.deepEqual(parseDiscountInput(""), { amount: 0, invalid: false });
    assert.deepEqual(parseDiscountInput("   "), { amount: 0, invalid: false });
});

test("exactly 0 is the explicit remove-discount value", () => {
    assert.deepEqual(parseDiscountInput("0"), { amount: 0, invalid: false });
});

test("a negative value is invalid, not silently coerced to 0", () => {
    const result = parseDiscountInput("-2");
    assert.equal(result.invalid, true);
});

test("a non-numeric value is invalid", () => {
    const result = parseDiscountInput("abc");
    assert.equal(result.invalid, true);
});

test("a valid positive amount is accepted", () => {
    assert.deepEqual(parseDiscountInput("5.5"), { amount: 5.5, invalid: false });
});
