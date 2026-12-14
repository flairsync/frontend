import { test } from "node:test";
import assert from "node:assert/strict";
import { getBillingDiscountPercent } from "./billingDiscount.ts";

test("computes the real discount from quarterly vs monthly price (not a hardcoded label)", () => {
    // Pro: 49.99/mo monthly, 134.97/quarter — a real 10% off would be ~134.97
    // (49.99*3*0.9), so this case nets ~0%; make it unambiguous instead.
    assert.equal(getBillingDiscountPercent(134.97, 3, 59.99), 25);
});

test("computes the real discount from yearly vs monthly price", () => {
    assert.equal(getBillingDiscountPercent(199.99, 12, 19.99), 17);
});

test("computes a smaller discount for Enterprise quarterly", () => {
    assert.equal(getBillingDiscountPercent(259.99, 3, 99.99), 13);
});

test("returns null when the period price is actually more expensive per month (no discount to claim)", () => {
    assert.equal(getBillingDiscountPercent(400, 3, 99.99), null);
});

test("returns null for the monthly period itself (periodMonths <= 1)", () => {
    assert.equal(getBillingDiscountPercent(19.99, 1, 19.99), null);
});

test("returns null when there's no monthly sibling to compare against", () => {
    assert.equal(getBillingDiscountPercent(53.97, 3, 0), null);
});
