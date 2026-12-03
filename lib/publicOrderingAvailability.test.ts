import { test } from "node:test";
import assert from "node:assert/strict";
import { getPublicOrderingAvailability } from "./publicOrderingAvailability.ts";

// KAN-102: this is the exact scenario that regressed twice — a guest on /business/{slug}
// with no scanned table must never see dine-in offered or preselected.
test("no table context: dine-in is unavailable even when the business allows table ordering", () => {
    const result = getPublicOrderingAvailability({
        allowOrders: true,
        allowTableOrdering: true,
        allowTakeawayOrdering: true,
        hasTableContext: false,
    });
    assert.equal(result.canDineIn, false);
    assert.equal(result.canTakeaway, true);
    assert.equal(result.canOrder, true);
    assert.equal(result.tableOnlyNoTableContext, false);
});

test("a scanned table enables dine-in", () => {
    const result = getPublicOrderingAvailability({
        allowOrders: true,
        allowTableOrdering: true,
        allowTakeawayOrdering: true,
        hasTableContext: true,
    });
    assert.equal(result.canDineIn, true);
    assert.equal(result.canOrder, true);
});

test("table-only business with no table context can't order, and surfaces the explicit notice", () => {
    const result = getPublicOrderingAvailability({
        allowOrders: true,
        allowTableOrdering: true,
        allowTakeawayOrdering: false,
        hasTableContext: false,
    });
    assert.equal(result.canDineIn, false);
    assert.equal(result.canTakeaway, false);
    assert.equal(result.canOrder, false);
    assert.equal(result.tableOnlyNoTableContext, true);
});

test("ordering switched off entirely: no order type available, and no table-only notice (nothing to add in the first place)", () => {
    const result = getPublicOrderingAvailability({
        allowOrders: false,
        allowTableOrdering: true,
        allowTakeawayOrdering: false,
        hasTableContext: false,
    });
    assert.equal(result.canOrder, false);
    assert.equal(result.tableOnlyNoTableContext, false);
});

test("takeaway-only business can order without any table context", () => {
    const result = getPublicOrderingAvailability({
        allowOrders: true,
        allowTableOrdering: false,
        allowTakeawayOrdering: true,
        hasTableContext: false,
    });
    assert.equal(result.canTakeaway, true);
    assert.equal(result.canOrder, true);
    assert.equal(result.tableOnlyNoTableContext, false);
});
