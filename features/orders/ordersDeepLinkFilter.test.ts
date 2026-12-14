import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveInitialOrdersStatusFilter, shouldFallBackToAllOrders } from "./ordersDeepLinkFilter.ts";

test("an explicit status param always wins, even alongside an orderId", () => {
    assert.deepEqual(resolveInitialOrdersStatusFilter("all", true), { statusFilter: "all", defaultedByOrderId: false });
    assert.deepEqual(resolveInitialOrdersStatusFilter("ongoing", true), { statusFilter: "ongoing", defaultedByOrderId: false });
});

test("a bare orderId deep link (the notification case) defaults to ongoing, not all", () => {
    assert.deepEqual(resolveInitialOrdersStatusFilter(null, true), { statusFilter: "ongoing", defaultedByOrderId: true });
});

test("no status and no orderId just defaults to ongoing, un-flagged", () => {
    assert.deepEqual(resolveInitialOrdersStatusFilter(null, false), { statusFilter: "ongoing", defaultedByOrderId: false });
});

const basePayload = {
    foundMatch: false,
    fetchingOrders: false,
    ordersLoaded: true,
    defaultedByOrderId: true,
    alreadyTriedFallback: false,
    statusFilter: "ongoing" as const,
};

test("falls back to all when the order isn't found in the ongoing list we defaulted to", () => {
    assert.equal(shouldFallBackToAllOrders(basePayload), true);
});

test("does not fall back once the order is found", () => {
    assert.equal(shouldFallBackToAllOrders({ ...basePayload, foundMatch: true }), false);
});

test("does not fall back while orders are still loading", () => {
    assert.equal(shouldFallBackToAllOrders({ ...basePayload, fetchingOrders: true }), false);
    assert.equal(shouldFallBackToAllOrders({ ...basePayload, ordersLoaded: false }), false);
});

test("does not fall back more than once", () => {
    assert.equal(shouldFallBackToAllOrders({ ...basePayload, alreadyTriedFallback: true }), false);
});

test("never overrides a status the URL/user explicitly set", () => {
    assert.equal(shouldFallBackToAllOrders({ ...basePayload, defaultedByOrderId: false }), false);
});

test("does nothing once already widened to all", () => {
    assert.equal(shouldFallBackToAllOrders({ ...basePayload, statusFilter: "all" }), false);
});
