import React, { useState } from 'react';
import { useNotifications } from '@/features/notifications/useNotifications';
import { NotificationPayload, NotificationRecipient } from '@/features/notifications/types';
import { navigate } from 'vike/client/router';
import { formatDistanceToNow } from 'date-fns';
import { Bell, ShieldAlert, Calendar, Tag, ShoppingBag, CheckCircle2, Package, UserX } from 'lucide-react';
import { EmptyState } from '@/components/shared/EmptyState';

const getIconForType = (type: NotificationPayload['type']) => {
    switch (type) {
        case 'SHIFT_PUBLISHED':
        case 'SHIFT_CREATED':
        case 'SHIFT_UPDATED':
            return <Calendar className="w-5 h-5 text-indigo-500" />;
        case 'SHIFT_NO_SHOW': return <UserX className="w-5 h-5 text-red-500" />;
        case 'SECURITY': return <ShieldAlert className="w-5 h-5 text-red-500" />;
        case 'RESERVATION': return <Calendar className="w-5 h-5 text-blue-500" />;
        case 'PROMO': return <Tag className="w-5 h-5 text-green-500" />;
        case 'ORDER': return <ShoppingBag className="w-5 h-5 text-amber-500" />;
        case 'INVENTORY_LOW_STOCK': return <Package className="w-5 h-5 text-orange-500" />;
        case 'ALERT':
        default: return <Bell className="w-5 h-5 text-gray-500" />;
    }
};

const PAGE_SIZE = 50;

export const NotificationList = ({ filterType = 'all' }: { filterType?: string }) => {
    const [limit, setLimit] = useState(PAGE_SIZE);
    const {
        notifications,
        totalPages,
        currentPage,
        loadingNotifications,
        fetchingNotifications,
        markAsRead,
        markAllAsRead,
        markingAsRead,
        markingAllAsRead
    } = useNotifications(limit, 0);

    if (loadingNotifications) {
        return <div className="p-8 text-center text-muted-foreground animate-pulse">Loading notifications...</div>;
    }

    const hasMore = currentPage < totalPages;
    const handleLoadMore = () => setLimit((prev) => prev + PAGE_SIZE);

    const filteredNotifications = filterType === 'all'
        ? notifications
        : notifications.filter(n => n.notification.type === filterType);

    if (!filteredNotifications || filteredNotifications.length === 0) {
        return (
            <div className="bg-background rounded-lg border shadow-sm">
                <EmptyState title="No notifications to display." />
            </div>
        );
    }

    const handleMarkAllRead = () => {
        markAllAsRead();
    };

    const handleNotificationClick = (record: NotificationRecipient) => {
        const { notification, id, isRead } = record;

        if (!isRead) {
            markAsRead(id);
        }

        switch (notification.type) {
            case 'SHIFT_PUBLISHED':
            case 'SHIFT_CREATED':
            case 'SHIFT_UPDATED': {
                const bizId = notification.payload?.businessId;
                if (bizId) navigate(`/manage/${bizId}/staff/shifts?tab=schedule`);
                break;
            }
            case 'SHIFT_SWAP_REQUEST':
            case 'TIME_OFF_APPROVED': {
                const bizId = notification.payload?.businessId;
                if (bizId) navigate(`/manage/${bizId}/staff/shifts?tab=requests`);
                break;
            }
            case 'SHIFT_NO_SHOW': {
                const bizId = notification.payload?.businessId;
                if (bizId) navigate(`/manage/${bizId}/staff/shifts?tab=schedule`);
                break;
            }
            case 'INVENTORY_LOW_STOCK': {
                const bizId = notification.payload?.businessId;
                if (bizId) navigate(`/manage/${bizId}/owner/inventory?tab=low-stock`);
                break;
            }
            case 'RESERVATION': {
                const bizId = notification.payload?.businessId;
                const resId = notification.payload?.reservationId;
                if (bizId && resId) navigate(`/manage/${bizId}/owner/reservations?reservationId=${resId}`);
                else if (bizId) navigate(`/manage/${bizId}/owner/reservations`);
                break;
            }
            case 'ORDER': {
                const bizId = notification.payload?.businessId;
                const orderId = notification.payload?.orderId;
                if (!bizId) break;
                // KAN-123: ORDER covers two different audiences with the same payload
                // shape — the owner/staff "needs confirmation" push (OrderEventsListener
                // .handleOrderCreated) and the guest's own order-lifecycle updates
                // (.sendOrderNotification, always addressed to the orderer). Only the
                // former is ever sent to staff, so its distinct title is what tells them
                // apart — there's no role flag on the notification itself.
                if (notification.title === 'New order needs confirmation') {
                    if (orderId) navigate(`/manage/${bizId}/owner/orders?orderId=${orderId}`);
                    else navigate(`/manage/${bizId}/owner/orders?status=ongoing`);
                } else if (notification.payload?.tableId) {
                    navigate(`/diner/${bizId}/order`);
                }
                break;
            }
            default:
                break;
        }
    };

    return (
        <div className="flex flex-col w-full bg-background rounded-lg border shadow-sm">
            <div className="flex items-center justify-between p-4 border-b">
                <h3 className="text-lg font-semibold">Your Notifications</h3>
                <button
                    onClick={handleMarkAllRead}
                    disabled={markingAllAsRead}
                    className="text-sm text-primary hover:underline disabled:opacity-50 flex items-center gap-1"
                >
                    <CheckCircle2 className="w-4 h-4" />
                    Mark all as read
                </button>
            </div>
            <div className="divide-y max-h-[600px] overflow-y-auto">
                {filteredNotifications.map((record) => {
                    const { notification, isRead, id } = record;
                    return (
                        <div
                            key={id}
                            onClick={() => handleNotificationClick(record)}
                            className={`p-4 flex gap-4 transition-colors hover:bg-muted/50 cursor-pointer ${!isRead ? 'bg-muted/20' : ''}`}
                        >
                            <div className="flex-shrink-0 mt-1">
                                {getIconForType(notification.type)}
                            </div>
                            <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-2">
                                    <h4 className={`text-sm font-medium ${!isRead ? 'text-foreground font-semibold' : 'text-muted-foreground'}`}>
                                        {notification.title}
                                    </h4>
                                    <span className="text-xs text-muted-foreground whitespace-nowrap">
                                        {formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true })}
                                    </span>
                                </div>
                                <p className={`mt-1 text-sm ${!isRead ? 'text-foreground' : 'text-muted-foreground'}`}>
                                    {notification.message}
                                </p>
                                {notification.type === 'INVENTORY_LOW_STOCK' && notification.payload && (
                                    <p className="mt-1 text-xs text-orange-600 font-medium">
                                        Stock: {notification.payload.currentQuantity} / Threshold: {notification.payload.threshold}
                                    </p>
                                )}
                                {notification.type === 'RESERVATION' && notification.payload?.reservationId && (
                                    <p className="mt-1 text-xs text-blue-600 font-medium underline cursor-pointer">
                                        View reservation →
                                    </p>
                                )}
                            </div>
                            {!isRead && (
                                <button
                                    onClick={() => markAsRead(id)}
                                    disabled={markingAsRead}
                                    className="flex-shrink-0 self-center w-3 h-3 bg-blue-500 rounded-full"
                                    title="Mark as read"
                                />
                            )}
                        </div>
                    );
                })}
            </div>
            {hasMore && (
                <div className="p-3 border-t text-center">
                    <button
                        onClick={handleLoadMore}
                        disabled={fetchingNotifications}
                        className="text-sm text-primary hover:underline disabled:opacity-50"
                    >
                        {fetchingNotifications ? 'Loading...' : 'Load more'}
                    </button>
                </div>
            )}
        </div>
    );
};
