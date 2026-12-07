import { test } from "node:test";
import assert from "node:assert/strict";
import { getOrderCustomerLabel } from "./customerLabel.ts";

// Extras ticket: the owner/staff Orders lists called every non-dine_in order
// "Walk-in", including online orders placed by a signed-in guest.
const t = (key: string) => key.split(".").pop() as string;

test("dine_in with a table shows the table name", () => {
    assert.equal(
        getOrderCustomerLabel({ type: "dine_in", table: { id: "t1", name: "Table 6" } }, t),
        "Table 6",
    );
});

test("a signed-in guest's order shows their name, regardless of order type", () => {
    assert.equal(
        getOrderCustomerLabel(
            { type: "takeaway", table: undefined, user: { id: "u1", firstName: "Ada", lastName: "Lovelace" } },
            t,
        ),
        "Ada Lovelace",
    );
});

test("an anonymous guest checkout (guestEmail, no account) shows Guest", () => {
    assert.equal(
        getOrderCustomerLabel({ type: "delivery", table: undefined, guestEmail: "a@b.com" }, t),
        "guest",
    );
});

test("a non-dine_in order with no identifiable customer shows Online, not Walk-in", () => {
    assert.equal(
        getOrderCustomerLabel({ type: "takeaway", table: undefined }, t),
        "online",
    );
});

test("a dine_in order with no table (shouldn't happen, but) falls back to Walk-in", () => {
    assert.equal(
        getOrderCustomerLabel({ type: "dine_in", table: undefined }, t),
        "walk_in",
    );
});

test("user name takes priority over guestEmail if somehow both are present", () => {
    assert.equal(
        getOrderCustomerLabel(
            { type: "takeaway", table: undefined, user: { id: "u1", firstName: "Ada" }, guestEmail: "a@b.com" },
            t,
        ),
        "Ada",
    );
});
