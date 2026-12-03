import { useQuery, useMutation, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { usePageContext } from "vike-react/usePageContext";
import {
    getNotificationsApiCall,
    getUnreadCountApiCall,
    markAsReadApiCall,
    markAllAsReadApiCall,
    getPreferencesApiCall,
    updatePreferencesApiCall
} from "./service";
import { NotificationRecipient } from "./types";
import { PaginatedData } from "../shared/api-response";

// `enabledOverride` lets a caller on a prerendered page (pageContext.user is frozen at
// build time there, see LandingHeader's `liveAuthCheck`) supply its own live auth result
// instead of relying on usePageContext().user — without it, this always fell back to that
// check (KAN-109: the landing header's bell never fetched because of this, even though the
// user actually was signed in).
export const useNotifications = (limit: number = 20, offset: number = 0, enabledOverride?: boolean) => {
    const queryClient = useQueryClient();
    const { user } = usePageContext();
    const enabled = enabledOverride ?? (user != null);

    const {
        data: notificationsData,
        isLoading: loadingNotifications,
        isFetching: fetchingNotifications,
        error: notificationsError,
        refetch: refetchNotifications
    } = useQuery<PaginatedData<NotificationRecipient>>({
        queryKey: ['notifications', limit, offset],
        queryFn: () => getNotificationsApiCall(limit, offset),
        enabled,
        placeholderData: keepPreviousData,
    });

    const {
        data: unreadCountData,
        isLoading: loadingUnreadCount,
        error: unreadCountError,
        refetch: refetchUnreadCount
    } = useQuery({
        queryKey: ['notifications', 'unread-count'],
        queryFn: getUnreadCountApiCall,
        enabled,
        // KAN-123 follow-up: the push channel (useNotificationSocket) already invalidates
        // this on every incoming notification — this polling interval is a safety net for
        // whatever that channel can miss (a dropped SSE connection mid-reconnect, FCM
        // permission never granted and no push wired at all), so the bell self-corrects
        // within a short window instead of needing a manual page reload.
        refetchInterval: 30_000,
    });

    const {
        mutate: markAsRead,
        isPending: markingAsRead
    } = useMutation({
        mutationFn: markAsReadApiCall,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['notifications'] });
        }
    });

    const {
        mutate: markAllAsRead,
        isPending: markingAllAsRead
    } = useMutation({
        mutationFn: markAllAsReadApiCall,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['notifications'] });
        }
    });

    return {
        notifications: notificationsData?.data || [],
        totalPages: notificationsData?.pages ?? 1,
        currentPage: notificationsData?.current ?? 1,
        loadingNotifications,
        fetchingNotifications,
        notificationsError,
        refetchNotifications,

        unreadCount: unreadCountData?.data?.count || 0,
        loadingUnreadCount,
        unreadCountError,
        refetchUnreadCount,

        markAsRead,
        markingAsRead,

        markAllAsRead,
        markingAllAsRead
    };
};

export const useNotificationPreferences = () => {
    const queryClient = useQueryClient();
    const { user } = usePageContext();

    const {
        data: preferencesData,
        isLoading: loadingPreferences,
        error: preferencesError,
    } = useQuery({
        queryKey: ['notification-preferences'],
        queryFn: getPreferencesApiCall,
        enabled: user != null,
    });

    const {
        mutate: updatePreferences,
        isPending: updatingPreferences
    } = useMutation({
        mutationFn: updatePreferencesApiCall,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['notification-preferences'] });
        }
    });

    return {
        preferences: preferencesData?.data || [],
        loadingPreferences,
        preferencesError,
        updatePreferences,
        updatingPreferences
    };
}
