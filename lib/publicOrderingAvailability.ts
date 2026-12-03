// Single source of truth for "can a guest order, and how" on the public business page
// (/business/{slug}) and Diner Mode's own table-scanned flow. Both BusinessDetailsMenu
// (gates the Add buttons) and BusinessOrderCartSheet (gates the order-type radio and the
// submit button) must agree on this, or a guest can add items the cart then can't submit
// (KAN-102) — it regressed twice already from the two components drifting apart.
export interface PublicOrderingOptions {
    allowOrders: boolean;
    allowTableOrdering: boolean;
    allowTakeawayOrdering: boolean;
    hasTableContext: boolean;
}

export interface PublicOrderingAvailability {
    canDineIn: boolean;
    canTakeaway: boolean;
    canOrder: boolean;
    // Ordering is on, but the only valid order type here is dine-in and there's no
    // scanned table to attach the order to — nothing on this page can succeed.
    tableOnlyNoTableContext: boolean;
}

export function getPublicOrderingAvailability({
    allowOrders,
    allowTableOrdering,
    allowTakeawayOrdering,
    hasTableContext,
}: PublicOrderingOptions): PublicOrderingAvailability {
    const canDineIn = allowOrders && allowTableOrdering && hasTableContext;
    const canTakeaway = allowOrders && allowTakeawayOrdering;
    const canOrder = canDineIn || canTakeaway;

    return {
        canDineIn,
        canTakeaway,
        canOrder,
        tableOnlyNoTableContext: allowOrders && allowTableOrdering && !allowTakeawayOrdering && !hasTableContext,
    };
}
