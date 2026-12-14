import React, { useState, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { usePageContext } from "vike-react/usePageContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { useOrders } from "@/features/orders/useOrders";
import { resolveInitialOrdersStatusFilter, shouldFallBackToAllOrders } from "@/features/orders/ordersDeepLinkFilter";
import { useFloors } from "@/features/floor-plan/useFloorPlan";
import { useBusinessBasicDetails } from "@/features/business/useBusinessBasicDetails";
import { getCurrencySymbol } from "@/utils/currency";
import { Badge } from "@/components/ui/badge";
import { Plus, Eye, CheckCircle2, CheckSquare, PlusCircle, CreditCard, Clock, Utensils, Hash, MoreHorizontal, XCircle, ArrowRightLeft, ChefHat, ThumbsDown, Receipt, X, Search, MapPin, Zap } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import ReceiptView from "@/components/pos/ReceiptView";
import { AddItemsModal } from "@/components/staff/orders/AddItemsModal";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { StaffAddOrderDrawer } from "@/components/staff/orders/StaffAddOrderDrawer";
import { OrderDetailsModal } from "@/components/staff/orders/OrderDetailsModal";
import { PaymentModal } from "@/components/staff/orders/PaymentModal";
import { CancelOrderModal } from "@/components/staff/orders/CancelOrderModal";
import { ForceCloseOrderModal } from "@/components/staff/orders/ForceCloseOrderModal";
import { TransferTableModal } from "@/components/staff/orders/TransferTableModal";
import { Order } from "@/features/orders/service";
import { getOrderCustomerLabel } from "@/features/orders/customerLabel";
import { format } from "date-fns";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ActiveOrdersView } from "@/components/management/orders/ActiveOrdersView";
import { DatePickerWithRange } from "@/components/ui/date-picker-with-range";
import { DateRange } from "react-day-picker";
import { formatOrderTimestamp } from "@/lib/dateUtils";
import AdvancedControls from "@/components/management/simple/AdvancedControls";
import { useParamFromAction } from "@/features/navigation/actionBus";
import { TableEmptyState } from "@/components/shared/EmptyState";
import ResponsiveList from "@/components/management/simple/ResponsiveList";

const OwnerOrdersPage: React.FC = () => {
    const { t } = useTranslation("management");
    const { routeParams } = usePageContext();
    const businessId = routeParams.id;

    const [addItemsModalOpen, setAddItemsModalOpen] = useState(false);
    const [createOrderOpen, setCreateOrderOpen] = useState(false);

    // Details Modal State
    const [detailsModalOpen, setDetailsModalOpen] = useState(false);
    const [selectedOrderDetails, setSelectedOrderDetails] = useState<Order | null>(null);

    // Payment Modal State
    const [paymentModalOpen, setPaymentModalOpen] = useState(false);
    const [selectedOrderForPayment, setSelectedOrderForPayment] = useState<Order | null>(null);

    // Cancel & Force Close Modal States
    const [cancelModalOpen, setCancelModalOpen] = useState(false);
    const [selectedOrderForCancel, setSelectedOrderForCancel] = useState<Order | null>(null);
    const [forceCloseModalOpen, setForceCloseModalOpen] = useState(false);
    const [selectedOrderForForceClose, setSelectedOrderForForceClose] = useState<Order | null>(null);

    // Transfer Table Modal State
    const [transferModalOpen, setTransferModalOpen] = useState(false);
    const [selectedOrderForTransfer, setSelectedOrderForTransfer] = useState<Order | null>(null);

    // Receipt Modal State
    const [receiptModalOpen, setReceiptModalOpen] = useState(false);
    const [selectedOrderForReceipt, setSelectedOrderForReceipt] = useState<Order | null>(null);

    const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
    const [selectedOrderIds, setSelectedOrderIds] = useState<Set<string>>(new Set());
    const [statusFilter, setStatusFilter] = useState<"ongoing" | "all">("ongoing");
    const [filterType, setFilterType] = useState<string>("All");
    const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined);
    const [tableFilter, setTableFilter] = useState<string>("all");
    const [customerNameInput, setCustomerNameInput] = useState<string>("");
    const [customerNameFilter, setCustomerNameFilter] = useState<string>("");
    const customerNameDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const [page, setPage] = useState(1);
    // KAN notification-deep-link bug: a notification's orderId used to always
    // default the filter to "all" ("Order History"), even though the order it
    // points at (e.g. "New order needs confirmation") is almost always still
    // active. These two refs let the orderId-matching effect below try
    // "ongoing" first and widen to "all" only as a one-time fallback if the
    // order truly isn't there (e.g. it was already completed/cancelled by the
    // time the link is opened) — and only when we picked "ongoing" ourselves,
    // never overriding a status the URL (or the user) explicitly set.
    const orderIdDefaultedStatusRef = useRef(false);
    const orderIdFallbackTriedRef = useRef(false);

    // Easy View's action bar publishes the filter in place rather than
    // navigating. Same accepted values as the URL reader below.
    useParamFromAction("status", (status) => {
        if (status === "ongoing" || status === "all") setStatusFilter(status);
    });

    // Drives the Easy View "More filters" disclosure: its badge, and whether it
    // has to start open because something is already narrowing the list.
    const activeFilterCount =
        (filterType !== "All" ? 1 : 0) +
        (tableFilter !== "all" ? 1 : 0) +
        (customerNameFilter ? 1 : 0) +
        (dateRange?.from ? 1 : 0);

    useEffect(() => {
        setPage(1);
    }, [statusFilter, dateRange, tableFilter, customerNameFilter]);

    React.useEffect(() => {
        if (typeof window !== "undefined") {
            const params = new URLSearchParams(window.location.search);
            const t = params.get("type");
            const s = params.get("status");
            const start = params.get("startDate");
            const end = params.get("endDate");

            if (t) setFilterType(t);
            // KAN: a notification's orderId points at an order that's almost always
            // still active (e.g. "New order needs confirmation" is only ever sent for a
            // pending order) — default to "ongoing" so the filter shown matches the
            // order's real status, unless the link already specified a status
            // explicitly. The effect below widens to "all" as a one-time fallback if
            // the order isn't actually there (e.g. it was completed/cancelled by the
            // time the link is opened).
            const { statusFilter: resolvedStatusFilter, defaultedByOrderId } = resolveInitialOrdersStatusFilter(s, !!params.get("orderId"));
            if (s === "ongoing" || s === "all" || params.get("orderId")) {
                setStatusFilter(resolvedStatusFilter);
                orderIdDefaultedStatusRef.current = defaultedByOrderId;
            }
            if (start || end) {
                setDateRange({
                    from: start ? new Date(`${start}T00:00:00`) : undefined,
                    to: end ? new Date(`${end}T00:00:00`) : undefined
                });
            }

            // Cleanup non-order parameters
            // "action" is the Easy View deep link (see useActionParam); it is
            // consumed and removed by whichever child handles it, so it must
            // survive this cleanup rather than being stripped on arrival.
            // "orderId" (KAN-123: notification deep link) is consumed and stripped
            // by the effect below once the matching order is found, not here.
            const allowedParams = ["type", "status", "startDate", "endDate", "action", "orderId"];
            let changed = false;
            for (const key of Array.from(params.keys())) {
                if (!allowedParams.includes(key)) {
                    params.delete(key);
                    changed = true;
                }
            }
            if (changed) {
                const url = new URL(window.location.href);
                url.search = params.toString();
                window.history.replaceState({}, "", url.toString());
            }
        }
    }, []);

    React.useEffect(() => {
        if (typeof window !== "undefined") {
            const url = new URL(window.location.href);
            if (filterType && filterType !== "All") url.searchParams.set("type", filterType);
            else url.searchParams.delete("type");

            url.searchParams.set("status", statusFilter);

            if (dateRange?.from) url.searchParams.set("startDate", format(dateRange.from, "yyyy-MM-dd"));
            else url.searchParams.delete("startDate");

            if (dateRange?.to) url.searchParams.set("endDate", format(dateRange.to, "yyyy-MM-dd"));
            else url.searchParams.delete("endDate");

            window.history.replaceState({}, "", url.toString());
        }
    }, [filterType, statusFilter, dateRange]);

    useEffect(() => {
        if (customerNameDebounceRef.current) clearTimeout(customerNameDebounceRef.current);
        customerNameDebounceRef.current = setTimeout(() => {
            setCustomerNameFilter(customerNameInput.trim());
        }, 400);
        return () => {
            if (customerNameDebounceRef.current) clearTimeout(customerNameDebounceRef.current);
        };
    }, [customerNameInput]);

    const handleOpenAddItems = (orderId: string) => {
        setSelectedOrderId(orderId);
        setAddItemsModalOpen(true);
    };

    const handleViewDetails = (order: Order) => {
        setSelectedOrderDetails(order);
        setDetailsModalOpen(true);
    };

    const handleOpenPayment = (order: Order) => {
        setSelectedOrderForPayment(order);
        setPaymentModalOpen(true);
    };

    const handleOpenCancel = (order: Order) => {
        setSelectedOrderForCancel(order);
        setCancelModalOpen(true);
    };

    const handleOpenForceClose = (order: Order) => {
        setSelectedOrderForForceClose(order);
        setForceCloseModalOpen(true);
    };

    const handleOpenTransfer = (order: Order) => {
        setSelectedOrderForTransfer(order);
        setTransferModalOpen(true);
    };

    const handleViewReceipt = (order: Order) => {
        setSelectedOrderForReceipt(order);
        setReceiptModalOpen(true);
    };

    const {
        orders,
        totalPages,
        currentPage,
        fetchingOrders,
        acceptOrder,
        isAcceptingOrder,
        rejectOrder,
        isRejectingOrder,
        prepareOrder,
        isPreparingOrder,
        readyOrder,
        isMarkingReady,
        serveOrder,
        isMarkingServed,
        completeOrder,
        isCompletingOrder,
        quickCompleteOrder,
        isQuickCompletingOrder,
        batchUpdateOrders,
        isBatchUpdating,
    } = useOrders(
        businessId,
        statusFilter,
        dateRange?.from ? format(dateRange.from, "yyyy-MM-dd") : undefined,
        dateRange?.to ? format(dateRange.to, "yyyy-MM-dd") : undefined,
        tableFilter !== "all" ? tableFilter : undefined,
        customerNameFilter || undefined,
        true,
        page,
    );

    // KAN-123 / KAN notification-deep-link bug: a notification click lands here
    // with ?orderId=... — open that order's details once it shows up in the
    // current page of results, then drop the param so a refresh doesn't
    // reopen it. If we defaulted the filter to "ongoing" ourselves (see the
    // mount effect above) and the order isn't in that page — most likely
    // because it was already completed/cancelled by the time the link was
    // opened — widen to "all" exactly once so the deep link still finds it.
    useEffect(() => {
        if (typeof window === "undefined") return;
        const orderId = new URLSearchParams(window.location.search).get("orderId");
        if (!orderId) return;
        const match = orders?.find((o: any) => o.id === orderId);
        if (!match) {
            const shouldFallBack = shouldFallBackToAllOrders({
                foundMatch: false,
                fetchingOrders,
                ordersLoaded: orders !== undefined,
                defaultedByOrderId: orderIdDefaultedStatusRef.current,
                alreadyTriedFallback: orderIdFallbackTriedRef.current,
                statusFilter,
            });
            if (shouldFallBack) {
                orderIdFallbackTriedRef.current = true;
                setStatusFilter("all");
            }
            return;
        }

        handleViewDetails(match);

        const url = new URL(window.location.href);
        url.searchParams.delete("orderId");
        window.history.replaceState({}, "", url.toString());
    }, [orders, fetchingOrders, statusFilter]);

    // Fetch floors to get table mappings
    const { floors } = useFloors(businessId, true);
    const allTables = floors?.flatMap((f: any) => (f.tables || []).map((t: any) => ({ ...t, floorName: f.name }))) || [];

    const { businessBasicDetails } = useBusinessBasicDetails(businessId);
    const currencySymbol = getCurrencySymbol(businessBasicDetails?.currency);

    const getTableLabel = (tableId?: string) => {
        if (!tableId) return null;
        const table = allTables.find((t: any) => t.id === tableId);
        if (table) {
            return `${table.floorName} - ${table.name}`;
        }
        return "Unknown Table";
    };

    const getItemsCount = (order: Order) => {
        return order.items?.reduce((acc: number, item: any) => acc + item.quantity, 0) || 0;
    };

    const getStatusVariant = (status: string) => {
        switch (status) {
            case "created": return "secondary";
            case "accepted": return "outline";
            case "preparing": return "secondary";
            case "ready": return "default";
            case "completed": return "default";
            case "rejected": return "destructive";
            case "canceled": return "destructive";
            default: return "outline";
        }
    };

    const getStatusLabel = (status: string) => {
        const known = ["created", "accepted", "preparing", "ready", "completed", "rejected", "canceled"];
        return known.includes(status) ? t(`orders.status_labels.${status}`) : status;
    };

    const isTerminal = (status: string) => ["completed", "rejected", "canceled"].includes(status);

    const filteredOrders = filterType === "All" ? orders : orders?.filter((o: any) => o.type === filterType.toLowerCase());

    const nonTerminalFiltered = (filteredOrders ?? []).filter((o: any) => !isTerminal(o.status));
    const allSelected = nonTerminalFiltered.length > 0 && nonTerminalFiltered.every((o: any) => selectedOrderIds.has(o.id));
    const someSelected = selectedOrderIds.size > 0;

    const toggleOrder = (id: string) =>
        setSelectedOrderIds(prev => {
            const next = new Set(prev);
            next.has(id) ? next.delete(id) : next.add(id);
            return next;
        });

    const toggleAll = () =>
        setSelectedOrderIds(allSelected ? new Set() : new Set(nonTerminalFiltered.map((o: any) => o.id)));

    const handleBatchAction = (action: 'accept' | 'cancel' | 'reject') => {
        batchUpdateOrders({ orderIds: Array.from(selectedOrderIds), action });
        setSelectedOrderIds(new Set());
    };


    // Shared by the table row and the phone card — the order actions are long
    // and conditional, so they get one definition rather than two.
    const renderOrderActions = (o: any) => (
    <div className="flex justify-center">
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-8 w-8 p-0">
                    <span className="sr-only">{t("orders.open_menu")}</span>
                    <MoreHorizontal className="h-4 w-4" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                {!isTerminal(o.status) && (
                    <DropdownMenuItem
                        onClick={() => quickCompleteOrder(o.id, {
                            onSuccess: (updated: Order) => {
                                if (updated.status === "ready") handleOpenPayment(o);
                            },
                        })}
                        disabled={isQuickCompletingOrder}
                        className="text-purple-600 focus:text-purple-700"
                    >
                        <Zap className="mr-2 h-4 w-4" />
                        <span>{t("orders.actions.quick_complete")}</span>
                    </DropdownMenuItem>
                )}
                {o.paymentStatus !== "paid" && !isTerminal(o.status) && (
                    <DropdownMenuItem onClick={() => handleOpenPayment(o)} className="text-emerald-600 focus:text-emerald-700">
                        <CreditCard className="mr-2 h-4 w-4" />
                        <span>{t("orders.actions.add_payment")}</span>
                    </DropdownMenuItem>
                )}
                {o.status === "created" && (
                    <DropdownMenuItem onClick={() => acceptOrder(o.id)} disabled={isAcceptingOrder} className="text-blue-600 focus:text-blue-700">
                        <CheckCircle2 className="mr-2 h-4 w-4" />
                        <span>{t("orders.actions.accept")}</span>
                    </DropdownMenuItem>
                )}
                {o.status === "created" && (
                    <DropdownMenuItem onClick={() => rejectOrder({ orderId: o.id })} disabled={isRejectingOrder} className="text-red-600 focus:text-red-700">
                        <ThumbsDown className="mr-2 h-4 w-4" />
                        <span>{t("orders.actions.reject")}</span>
                    </DropdownMenuItem>
                )}
                {o.status === "accepted" && (
                    <DropdownMenuItem onClick={() => prepareOrder(o.id)} disabled={isPreparingOrder} className="text-orange-600 focus:text-orange-700">
                        <ChefHat className="mr-2 h-4 w-4" />
                        <span>{t("orders.actions.start_preparing")}</span>
                    </DropdownMenuItem>
                )}
                {o.status === "preparing" && (
                    <DropdownMenuItem onClick={() => readyOrder(o.id)} disabled={isMarkingReady} className="text-green-600 focus:text-green-700">
                        <CheckCircle2 className="mr-2 h-4 w-4" />
                        <span>{t("orders.actions.mark_ready")}</span>
                    </DropdownMenuItem>
                )}
                {o.status === "ready" && (
                    <DropdownMenuItem onClick={() => serveOrder(o.id)} disabled={isMarkingServed} className="text-green-600 focus:text-green-700">
                        <CheckCircle2 className="mr-2 h-4 w-4" />
                        <span>{t("orders.actions.mark_served")}</span>
                    </DropdownMenuItem>
                )}
                {o.status === "served" && o.paymentStatus === "paid" && (
                    <DropdownMenuItem onClick={() => completeOrder({ orderId: o.id })} disabled={isCompletingOrder} className="text-green-600 focus:text-green-700">
                        <CheckSquare className="mr-2 h-4 w-4" />
                        <span>{t("orders.actions.complete")}</span>
                    </DropdownMenuItem>
                )}
                {o.status === "served" && o.paymentStatus !== "paid" && (
                    <DropdownMenuItem onClick={() => handleOpenForceClose(o)} className="text-green-600 focus:text-green-700">
                        <CheckSquare className="mr-2 h-4 w-4" />
                        <span>{t("orders.actions.force_complete")}</span>
                    </DropdownMenuItem>
                )}
                {["created", "accepted", "preparing"].includes(o.status) && (
                    <DropdownMenuItem onClick={() => handleOpenAddItems(o.id)}>
                        <PlusCircle className="mr-2 h-4 w-4" />
                        <span>{t("orders.actions.add_items")}</span>
                    </DropdownMenuItem>
                )}
                {o.type === "dine_in" && !isTerminal(o.status) && (
                    <DropdownMenuItem onClick={() => handleOpenTransfer(o)}>
                        <ArrowRightLeft className="mr-2 h-4 w-4" />
                        <span>{t("orders.actions.transfer_table")}</span>
                    </DropdownMenuItem>
                )}
                {["created", "accepted", "preparing", "ready"].includes(o.status) && (
                    <DropdownMenuItem onClick={() => handleOpenCancel(o)} className="text-red-600 focus:text-red-700">
                        <XCircle className="mr-2 h-4 w-4" />
                        <span>{t("orders.actions.cancel")}</span>
                    </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={() => handleViewDetails(o)}>
                    <Eye className="mr-2 h-4 w-4" />
                    <span>{t("orders.actions.view_details")}</span>
                </DropdownMenuItem>
                {(o.status === "completed" || o.paymentStatus === "paid" || o.paymentStatus === "partially_paid") && (
                    <DropdownMenuItem onClick={() => handleViewReceipt(o)}>
                        <Receipt className="mr-2 h-4 w-4" />
                        <span>{t("orders.actions.view_receipt")}</span>
                    </DropdownMenuItem>
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    </div>
    );

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h1 className="text-3xl font-bold tracking-tight">{t("orders.title")}</h1>
                <Button className="gap-2" onClick={() => setCreateOrderOpen(true)}>
                    <Plus className="w-4 h-4" />
                    {t("orders.create_order")}
                </Button>
            </div>

            <Separator />

            <Tabs defaultValue="list" className="w-full">
                <TabsList className="mb-4 max-w-full justify-start overflow-x-auto">
                    <TabsTrigger value="list">{t("orders.title")}</TabsTrigger>
                    <TabsTrigger value="live">{t("orders.live_tables")}</TabsTrigger>
                </TabsList>

                <TabsContent value="list">
                    {/* Filter. In Easy View only the status switch shows by
                        default; the rest sit behind "More filters" so the common
                        case — "what's open right now" — needs no decisions. */}
                    <div className="flex flex-wrap items-center gap-2 mb-4">
                        <Select value={statusFilter} onValueChange={(val: any) => setStatusFilter(val)}>
                            <SelectTrigger className="w-40">
                                <SelectValue placeholder={t("orders.status")} />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="ongoing">{t("orders.ongoing_orders")}</SelectItem>
                                <SelectItem value="all">{t("orders.order_history")}</SelectItem>
                            </SelectContent>
                        </Select>

                        <AdvancedControls activeCount={activeFilterCount}>
                        <Select value={filterType} onValueChange={setFilterType}>
                            <SelectTrigger className="w-36">
                                <SelectValue placeholder={t("orders.filter_by_type")} />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="All">{t("shared.actions.all")}</SelectItem>
                                <SelectItem value="dine_in">{t("orders.dine_in")}</SelectItem>
                                <SelectItem value="takeaway">{t("orders.takeaway")}</SelectItem>
                                <SelectItem value="delivery">{t("orders.delivery")}</SelectItem>
                            </SelectContent>
                        </Select>

                        <Select value={tableFilter} onValueChange={setTableFilter}>
                            <SelectTrigger className="w-44">
                                <MapPin className="w-3.5 h-3.5 mr-1 text-muted-foreground" />
                                <SelectValue placeholder={t("orders.all_tables")} />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">{t("orders.all_tables")}</SelectItem>
                                {allTables.map((tbl: any) => (
                                    <SelectItem key={tbl.id} value={tbl.id}>
                                        {tbl.floorName} – {tbl.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        <div className="relative">
                            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
                            <Input
                                className="pl-8 w-44 h-9"
                                placeholder={t("orders.customer_name_placeholder")}
                                value={customerNameInput}
                                onChange={e => setCustomerNameInput(e.target.value)}
                            />
                            {customerNameInput && (
                                <button
                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                    onClick={() => setCustomerNameInput("")}
                                >
                                    <X className="w-3.5 h-3.5" />
                                </button>
                            )}
                        </div>

                        <DatePickerWithRange date={dateRange} setDate={setDateRange} />
                        </AdvancedControls>
                    </div>

                    {/* Bulk action toolbar */}
                    {someSelected && (
                        <div className="flex items-center gap-3 rounded-lg border bg-muted/60 px-4 py-2.5 mb-3">
                            <span className="text-sm font-medium text-muted-foreground">
                                {t("orders.selected_count", { count: selectedOrderIds.size })}
                            </span>
                            <Separator orientation="vertical" className="h-5" />
                            <Button
                                size="sm"
                                variant="outline"
                                className="h-8 gap-1.5 text-blue-600 border-blue-200 hover:bg-blue-50 hover:text-blue-700"
                                disabled={isBatchUpdating}
                                onClick={() => handleBatchAction('accept')}
                            >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                {t("orders.accept_all")}
                            </Button>
                            <Button
                                size="sm"
                                variant="outline"
                                className="h-8 gap-1.5 text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700"
                                disabled={isBatchUpdating}
                                onClick={() => handleBatchAction('cancel')}
                            >
                                <XCircle className="w-3.5 h-3.5" />
                                {t("orders.cancel_all")}
                            </Button>
                            <Button
                                size="sm"
                                variant="outline"
                                className="h-8 gap-1.5 text-orange-600 border-orange-200 hover:bg-orange-50 hover:text-orange-700"
                                disabled={isBatchUpdating}
                                onClick={() => handleBatchAction('reject')}
                            >
                                <ThumbsDown className="w-3.5 h-3.5" />
                                {t("orders.reject_all")}
                            </Button>
                            <Button
                                size="sm"
                                variant="ghost"
                                className="ml-auto h-8 w-8 p-0 text-muted-foreground"
                                onClick={() => setSelectedOrderIds(new Set())}
                            >
                                <X className="w-4 h-4" />
                            </Button>
                        </div>
                    )}

                    {/* Orders Table */}
                    <Card>
                        <CardHeader>
                            <CardTitle>{t("orders.title")}</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <ResponsiveList
                                items={filteredOrders}
                                loading={fetchingOrders}
                                keyFor={(o: any) => o.id}
                                empty={
                                    <div className="rounded-xl border border-dashed p-6 text-center">
                                        <p className="text-sm font-medium">
                                            {activeFilterCount > 0
                                                ? t("simple_mode.empty.filtered.title")
                                                : t("simple_mode.empty.orders.title")}
                                        </p>
                                        <p className="mt-1 text-xs text-muted-foreground">
                                            {activeFilterCount > 0
                                                ? t("simple_mode.empty.filtered.description")
                                                : t("simple_mode.empty.orders.description")}
                                        </p>
                                    </div>
                                }
                                renderCard={(o: any) => (
                                    <div className="space-y-2">
                                        {/* Table and total first: mid-service you're looking for
                                            "table 6" and what they owe, not an order id. */}
                                        <div className="flex items-start justify-between gap-2">
                                            <span className="font-medium">
                                                {getOrderCustomerLabel(o, t)}
                                            </span>
                                            <span className="shrink-0 font-semibold">
                                                {currencySymbol}{Number(o.totalAmount || 0).toFixed(2)}
                                            </span>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <Badge variant={getStatusVariant(o.status)} className="capitalize">
                                                {getStatusLabel(o.status)}
                                            </Badge>
                                            <Badge
                                                variant={o.paymentStatus === 'paid' ? 'default' : o.paymentStatus === 'partially_paid' ? 'outline' : 'secondary'}
                                                className="capitalize text-[10px] h-4"
                                            >
                                                {t(`orders.payment_status_labels.${o.paymentStatus || 'unpaid'}`)}
                                            </Badge>
                                            <Badge variant="outline" className="capitalize text-[10px] h-4">
                                                {o.type.replace("_", " ")}
                                            </Badge>
                                        </div>
                                        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                                            <span className="flex items-center gap-1">
                                                <Clock className="w-3 h-3" />{formatOrderTimestamp(o.createdAt)}
                                            </span>
                                            <span className="flex items-center gap-1">
                                                <Hash className="w-3 h-3" />{getItemsCount(o)}
                                            </span>
                                        </div>
                                        <div className="flex justify-end">{renderOrderActions(o)}</div>
                                    </div>
                                )}
                            >
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead className="w-10">
                                            <Checkbox
                                                checked={allSelected}
                                                onCheckedChange={toggleAll}
                                                aria-label={t("orders.select_all")}
                                            />
                                        </TableHead>
                                        <TableHead>{t("orders.col_order")}</TableHead>
                                        <TableHead>{t("orders.col_details")}</TableHead>
                                        <TableHead>{t("orders.items")}</TableHead>
                                        <TableHead>{t("orders.total")}</TableHead>
                                        <TableHead>{t("orders.status")}</TableHead>
                                        <TableHead className="text-center">{t("orders.col_actions")}</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {fetchingOrders ? (
                                        <TableRow><TableCell colSpan={7} className="text-center">{t("orders.loading")}</TableCell></TableRow>
                                    ) : filteredOrders?.length === 0 ? (
                                        <TableEmptyState
                                            colSpan={7}
                                            // An empty order list is usually a filter, not a new
                                            // restaurant — don't invite them to "add an order" when
                                            // the real fix is clearing a filter.
                                            title={activeFilterCount > 0
                                                ? t("simple_mode.empty.filtered.title")
                                                : t("simple_mode.empty.orders.title")}
                                            description={activeFilterCount > 0
                                                ? t("simple_mode.empty.filtered.description")
                                                : t("simple_mode.empty.orders.description")}
                                            action={activeFilterCount > 0 ? undefined : {
                                                label: t("simple_mode.actions.orders.add"),
                                                onClick: () => setCreateOrderOpen(true),
                                            }}
                                        />
                                    ) : (
                                        filteredOrders?.map((o: any) => (
                                            <TableRow key={o.id} data-state={selectedOrderIds.has(o.id) ? "selected" : undefined}>
                                                <TableCell>
                                                    {!isTerminal(o.status) && (
                                                        <Checkbox
                                                            checked={selectedOrderIds.has(o.id)}
                                                            onCheckedChange={() => toggleOrder(o.id)}
                                                            aria-label={t("orders.select_order", { id: o.id.substring(0, 8) })}
                                                        />
                                                    )}
                                                </TableCell>
                                                <TableCell>
                                                    <div className="flex flex-col gap-1 items-start">
                                                        <span className="font-mono text-xs text-muted-foreground" title={o.id}>{o.id.substring(0, 8)}</span>
                                                        <Badge variant="outline" className="capitalize text-[10px] h-4">
                                                            {o.type.replace("_", " ")}
                                                        </Badge>
                                                    </div>
                                                </TableCell>
                                                <TableCell>
                                                    <div className="flex flex-col gap-1 items-start">
                                                        {o.type === 'dine_in' && o.table ? (
                                                            <span className="font-medium text-gray-800 text-sm">{o.table.name}</span>
                                                        ) : (
                                                            <span className="text-gray-600 italic text-sm">{getOrderCustomerLabel(o, t)}</span>
                                                        )}
                                                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                                            <Clock className="w-3 h-3" />
                                                            {formatOrderTimestamp(o.createdAt)}
                                                        </div>
                                                    </div>
                                                </TableCell>
                                                <TableCell>
                                                    <div className="flex items-center gap-1.5 text-sm text-gray-600">
                                                        <Hash className="w-3.5 h-3.5" />
                                                        {getItemsCount(o)}
                                                    </div>
                                                </TableCell>
                                                <TableCell className="font-semibold">{currencySymbol}{Number(o.totalAmount || 0).toFixed(2)}</TableCell>
                                                <TableCell>
                                                    <div className="flex flex-col gap-1 items-start">
                                                        <Badge variant={getStatusVariant(o.status)} className="capitalize">
                                                            {getStatusLabel(o.status)}
                                                        </Badge>
                                                        <Badge variant={o.paymentStatus === 'paid' ? 'default' : o.paymentStatus === 'partially_paid' ? 'outline' : 'secondary'} className="capitalize text-[10px] h-4">
                                                            {t(`orders.payment_status_labels.${o.paymentStatus || 'unpaid'}`)}
                                                        </Badge>
                                                    </div>
                                                </TableCell>
                                                <TableCell className="align-middle">{renderOrderActions(o)}</TableCell>
                                            </TableRow>
                                        ))
                                    )}
                                </TableBody>
                            </Table>
                            </ResponsiveList>

                            {totalPages > 1 && (
                                <div className="flex items-center justify-center gap-2 pt-4">
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        disabled={currentPage <= 1 || fetchingOrders}
                                        onClick={() => setPage(p => p - 1)}
                                    >
                                        {t("orders.pagination.previous")}
                                    </Button>
                                    <span className="text-sm text-muted-foreground">
                                        {t("orders.pagination.page_of", { page: currentPage, totalPages })}
                                    </span>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        disabled={currentPage >= totalPages || fetchingOrders}
                                        onClick={() => setPage(p => p + 1)}
                                    >
                                        {t("orders.pagination.next")}
                                    </Button>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="live">
                    <ActiveOrdersView businessId={businessId} />
                </TabsContent>
            </Tabs>

            <AddItemsModal
                businessId={businessId}
                orderId={selectedOrderId}
                open={addItemsModalOpen}
                onClose={() => setAddItemsModalOpen(false)}
            />

            <StaffAddOrderDrawer
                businessId={businessId}
                open={createOrderOpen}
                onOpenChange={setCreateOrderOpen}
            />

            <OrderDetailsModal
                businessId={businessId}
                order={selectedOrderDetails}
                open={detailsModalOpen}
                onClose={() => setDetailsModalOpen(false)}
            />

            <TransferTableModal
                open={transferModalOpen}
                onClose={() => setTransferModalOpen(false)}
                businessId={businessId}
                order={selectedOrderForTransfer}
            />

            <PaymentModal
                businessId={businessId}
                order={selectedOrderForPayment}
                open={paymentModalOpen}
                onClose={() => setPaymentModalOpen(false)}
            />

            <CancelOrderModal
                open={cancelModalOpen}
                onClose={() => setCancelModalOpen(false)}
                businessId={businessId}
                order={selectedOrderForCancel}
            />

            <ForceCloseOrderModal
                open={forceCloseModalOpen}
                onClose={() => setForceCloseModalOpen(false)}
                businessId={businessId}
                order={selectedOrderForForceClose}
            />

            <Dialog open={receiptModalOpen} onOpenChange={setReceiptModalOpen}>
                <DialogContent className="max-w-sm p-0">
                    <DialogHeader className="px-4 pt-4">
                        <DialogTitle>{t("orders.receipt_title")}</DialogTitle>
                    </DialogHeader>
                    {selectedOrderForReceipt && (
                        <ReceiptView
                            businessId={businessId}
                            orderId={selectedOrderForReceipt.id}
                            onClose={() => setReceiptModalOpen(false)}
                        />
                    )}
                </DialogContent>
            </Dialog>
        </div>
    );
};

export default OwnerOrdersPage;
