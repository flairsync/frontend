import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useNotifications } from '@/features/notifications/useNotifications';
import { useNotificationSocket } from '@/features/notifications/useNotificationSocket';
import { resolveOrderNotificationPath } from '@/features/notifications/resolveOrderNotificationPath';
import { navigate } from 'vike/client/router';
import { NotificationPayload } from '@/features/notifications/types';
import { formatDistanceToNow } from 'date-fns';
import { Bell, ShieldAlert, Calendar, Tag, ShoppingBag, CheckCircle2, ChevronRight, UserX } from 'lucide-react';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";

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
        case 'ALERT':
        default: return <Bell className="w-5 h-5 text-gray-500" />;
    }
};

type NotificationBubbleProps = {
    // KAN-109: pages rendered with LandingHeader's `liveAuthCheck` can't rely on
    // usePageContext().user (frozen at build time) to know whether to fetch — pass the
    // caller's own live auth result here to override that check. Omit it anywhere
    // pageContext.user is reliable (SSR per request), which is everywhere else.
    hasUser?: boolean;
};

export const NotificationBubble = ({ hasUser }: NotificationBubbleProps = {}) => {
    const { t } = useTranslation();
    // Initialize socket connection mapping to the user
    useNotificationSocket();

    // Shares the same ['notifications', 20, 0] cache entry as any other view on the page
    // using useNotifications()'s default limit (e.g. the staff dashboard) — fetching our
    // own smaller page here would otherwise fire a second, near-duplicate request for the
    // same "recent notifications" data. Slice down to 5 client-side for display.
    const { unreadCount, notifications: recentNotifications, markAsRead, markAllAsRead, refetchNotifications } = useNotifications(20, 0, hasUser);
    const notifications = recentNotifications.slice(0, 5);
    const [popoverOpen, setPopoverOpen] = useState(false);

    // KAN-127: the unread count has its own 30s poll (and the push channel's invalidate),
    // but the list itself had nothing refreshing it — it only picked up new items once
    // something else happened to remount this query (e.g. loading /notifications). Refetch
    // it whenever the count we just polled/pushed changes, and again whenever the popover
    // is opened, so what's shown there can't lag behind the badge.
    const previousUnreadCount = useRef(unreadCount);
    useEffect(() => {
        if (unreadCount !== previousUnreadCount.current) {
            previousUnreadCount.current = unreadCount;
            refetchNotifications();
        }
    }, [unreadCount, refetchNotifications]);

    const handleNavigateToHub = () => {
        navigate('/notifications');
    };

    const handleNotificationClick = (record: any) => {
        const { notification, id, isRead } = record;
        
        // Mark as read if not already
        if (!isRead) {
            markAsRead(id);
        }

        // Handle Redirection based on type and payload
        switch (notification.type) {
            case 'SHIFT_PUBLISHED':
            case 'SHIFT_CREATED':
            case 'SHIFT_UPDATED':
                const bizId = notification.payload?.businessId;
                if (bizId) {
                    navigate(`/manage/${bizId}/staff/shifts?tab=schedule`);
                } else {
                    navigate('/shifts');
                }
                break;
            case 'SHIFT_SWAP_REQUEST':
            case 'TIME_OFF_APPROVED':
                const bizIdReq = notification.payload?.businessId;
                if (bizIdReq) {
                    navigate(`/manage/${bizIdReq}/staff/shifts?tab=requests`);
                } else {
                    navigate('/shifts');
                }
                break;
            case 'SHIFT_NO_SHOW': {
                const bizIdNoShow = notification.payload?.businessId;
                if (bizIdNoShow) {
                    navigate(`/manage/${bizIdNoShow}/staff/shifts?tab=schedule`);
                } else {
                    navigate('/shifts');
                }
                break;
            }
            case 'ORDER': {
                const path = resolveOrderNotificationPath(notification);
                if (path) navigate(path);
                break;
            }
            default:
                // For other types, we might not have a specific redirection yet
                break;
        }
    };

    return (
        <Popover
            open={popoverOpen}
            onOpenChange={(open) => {
                setPopoverOpen(open);
                if (open) refetchNotifications();
            }}
        >
            <PopoverTrigger asChild>
                <button
                    className="relative p-2 text-muted-foreground hover:text-foreground hover:bg-muted/50 rounded-full transition-colors flex items-center justify-center"
                    aria-label={
                        unreadCount > 0
                            ? t("shared.notification_bell.aria_label_unread", { count: unreadCount })
                            : t("shared.notification_bell.aria_label_empty")
                    }
                >
                    <Bell className="w-5 h-5" aria-hidden="true" />

                    {unreadCount > 0 && (
                        <span
                            aria-hidden="true"
                            className="absolute top-0 right-0 inline-flex items-center justify-center w-4 h-4 text-[10px] font-bold text-white bg-red-500 rounded-full border-2 border-background transform translate-x-1/4 -translate-y-1/4"
                        >
                            {unreadCount > 99 ? '99+' : unreadCount}
                        </span>
                    )}
                </button>
            </PopoverTrigger>
            <PopoverContent className="w-80 max-w-[90vw] p-0" align="end">
                <div className="flex items-center justify-between p-4 border-b">
                    <h4 className="font-semibold">Notifications</h4>
                    {unreadCount > 0 && (
                        <button
                            onClick={() => markAllAsRead()}
                            className="text-xs text-primary hover:underline"
                        >
                            Mark all as read
                        </button>
                    )}
                </div>

                <div className="max-h-[300px] overflow-y-auto flex flex-col divide-y">
                    {(!notifications || notifications.length === 0) ? (
                        <div className="p-4 text-center text-sm text-muted-foreground">
                            No notifications yet.
                        </div>
                    ) : (
                        notifications.map((record) => {
                            const { notification, isRead, id } = record;
                            return (
                                <div
                                    key={id}
                                    onClick={() => handleNotificationClick(record)}
                                    className={`p-3 flex gap-3 transition-colors hover:bg-muted/50 cursor-pointer ${!isRead ? 'bg-muted/10' : ''}`}
                                >
                                    <div className="flex-shrink-0 mt-0.5">
                                        <div className="scale-75 origin-top-left">
                                            {getIconForType(notification.type)}
                                        </div>
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className={`text-sm ${!isRead ? 'text-foreground font-medium' : 'text-muted-foreground'}`}>
                                            {notification.title}
                                        </p>
                                        {/* KAN-140: the dropdown only showed the title ("Items added to
                                            order") — the useful part (which table, which order) was only
                                            visible after opening the full Notifications Hub. */}
                                        {notification.message && (
                                            <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                                                {notification.message}
                                            </p>
                                        )}
                                        <span className="text-[10px] text-muted-foreground block mt-1">
                                            {formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true })}
                                        </span>
                                    </div>
                                    {!isRead && (
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                markAsRead(id);
                                            }}
                                            className="flex-shrink-0 self-center w-2 h-2 bg-blue-500 rounded-full"
                                        />
                                    )}
                                </div>
                            );
                        })
                    )}
                </div>

                <div className="p-2 border-t text-center">
                    <button
                        onClick={handleNavigateToHub}
                        className="text-xs text-primary hover:underline flex items-center justify-center w-full gap-1 py-1"
                    >
                        Go to notifications hub <ChevronRight className="w-3 h-3" />
                    </button>
                </div>
            </PopoverContent>
        </Popover>
    );
};
