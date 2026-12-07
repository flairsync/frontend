import type { Order } from "./service";

// Extras ticket: the owner/staff Orders lists called every non-dine_in order
// "Walk-in" — including online orders placed by a signed-in guest, which
// aren't walk-ins at all. dine_in orders always carry a table (enforced
// server-side, KAN-102), so the only orders reaching the fallback are
// takeaway/delivery — walk-in only describes a dine_in customer seated
// without a reservation, so those get "Online" instead unless we can name
// who placed it. Kept in its own module (no flairapi import) so it stays
// testable under the plain node test runner.
export function getOrderCustomerLabel(
    order: Pick<Order, "type" | "table" | "user" | "guestEmail">,
    t: (key: string, opts?: Record<string, unknown>) => string,
): string {
    if (order.type === "dine_in" && order.table) return order.table.name;
    const name = [order.user?.firstName, order.user?.lastName].filter(Boolean).join(" ").trim();
    if (name) return name;
    if (order.guestEmail) return t("orders.guest");
    if (order.type !== "dine_in") return t("orders.online");
    return t("orders.walk_in");
}
