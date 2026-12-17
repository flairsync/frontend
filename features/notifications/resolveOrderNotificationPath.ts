// KAN-123/KAN-140: an ORDER notification covers two different audiences with the same
// payload shape — pushes to the owner/staff ("New order needs confirmation", "Items
// added to order") and the guest's own order-lifecycle updates — and there's no role
// flag on the notification itself, only its title. Shared by NotificationList and
// NotificationBubble so both navigate the same way on click.
const STAFF_FACING_TITLES = new Set([
    "New order needs confirmation",
    "Items added to order",
]);

export interface OrderNotificationLike {
    title: string;
    payload?: {
        businessId?: string;
        orderId?: string;
        tableId?: string | null;
    } | null;
}

export function resolveOrderNotificationPath(notification: OrderNotificationLike): string | null {
    const bizId = notification.payload?.businessId;
    if (!bizId) return null;

    if (STAFF_FACING_TITLES.has(notification.title)) {
        const orderId = notification.payload?.orderId;
        return orderId
            ? `/manage/${bizId}/owner/orders?orderId=${orderId}`
            : `/manage/${bizId}/owner/orders?status=ongoing`;
    }

    if (notification.payload?.tableId) {
        return `/diner/${bizId}/order`;
    }

    return null;
}
