import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveOrderNotificationPath } from "./resolveOrderNotificationPath.ts";

test("routes the owner 'needs confirmation' push to the order in owner/orders", () => {
    const path = resolveOrderNotificationPath({
        title: "New order needs confirmation",
        payload: { businessId: "biz-1", orderId: "order-1" },
    });
    assert.equal(path, "/manage/biz-1/owner/orders?orderId=order-1");
});

// KAN-140 follow-up: clicking "Items added to order" used to fall through to the
// tableId branch and send staff to the diner-facing order page instead of the owner
// order view — it needs the same staff-facing route as "needs confirmation".
test("routes the 'Items added to order' push to the order in owner/orders, not the diner page", () => {
    const path = resolveOrderNotificationPath({
        title: "Items added to order",
        payload: { businessId: "biz-1", orderId: "order-1", tableId: "table-1" },
    });
    assert.equal(path, "/manage/biz-1/owner/orders?orderId=order-1");
});

test("falls back to the ongoing-orders list when there's no orderId", () => {
    const path = resolveOrderNotificationPath({
        title: "New order needs confirmation",
        payload: { businessId: "biz-1" },
    });
    assert.equal(path, "/manage/biz-1/owner/orders?status=ongoing");
});

test("routes a guest's own table-order notification to diner mode", () => {
    const path = resolveOrderNotificationPath({
        title: "Order accepted",
        payload: { businessId: "biz-1", tableId: "table-1" },
    });
    assert.equal(path, "/diner/biz-1/order");
});

test("returns null for a guest notification with no table (nothing to open)", () => {
    const path = resolveOrderNotificationPath({
        title: "Order accepted",
        payload: { businessId: "biz-1" },
    });
    assert.equal(path, null);
});

test("returns null when there's no businessId at all", () => {
    const path = resolveOrderNotificationPath({ title: "Order accepted" });
    assert.equal(path, null);
});
