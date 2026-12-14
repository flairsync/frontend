// KAN notification-deep-link bug: clicking a "New order needs confirmation"
// notification opened the Orders page with the right order modal, but the
// status filter was set to "all" ("Order History") even though the order
// was Pending — because the page defaulted any ?orderId=... deep link
// (regardless of what kind of order it points at) straight to "all".
//
// Pulled out as plain functions (not inlined in the page component) so the
// decision logic can be unit-tested directly — this repo has no component
// test harness (node --test only), so this is the only way to cover it.
export type OrdersStatusFilter = 'ongoing' | 'all';

/**
 * What status filter the Orders page should start with, given the URL's
 * `status` param (if any) and whether it also carries a notification's
 * `orderId`. An explicit `status` param always wins. Otherwise, a bare
 * `orderId` deep link defaults to "ongoing" — the order it points at
 * (e.g. one needing confirmation) is almost always still active — and
 * `defaultedByOrderId` is returned so the caller knows it may need to widen
 * to "all" later if the order turns out not to be there.
 */
export function resolveInitialOrdersStatusFilter(
    statusParam: string | null,
    hasOrderId: boolean,
): { statusFilter: OrdersStatusFilter; defaultedByOrderId: boolean } {
    if (statusParam === 'ongoing' || statusParam === 'all') {
        return { statusFilter: statusParam, defaultedByOrderId: false };
    }
    if (hasOrderId) {
        return { statusFilter: 'ongoing', defaultedByOrderId: true };
    }
    return { statusFilter: 'ongoing', defaultedByOrderId: false };
}

/**
 * Whether the Orders page should widen its status filter from "ongoing" to
 * "all" to keep looking for a notification's target order — a one-time
 * fallback for the case where the order isn't active anymore (e.g. it was
 * completed or cancelled by the time the link was opened), so the deep link
 * still finds it instead of silently doing nothing.
 */
export function shouldFallBackToAllOrders(params: {
    foundMatch: boolean;
    fetchingOrders: boolean;
    ordersLoaded: boolean;
    defaultedByOrderId: boolean;
    alreadyTriedFallback: boolean;
    statusFilter: OrdersStatusFilter;
}): boolean {
    if (params.foundMatch) return false;
    return (
        !params.fetchingOrders &&
        params.ordersLoaded &&
        params.defaultedByOrderId &&
        !params.alreadyTriedFallback &&
        params.statusFilter === 'ongoing'
    );
}
