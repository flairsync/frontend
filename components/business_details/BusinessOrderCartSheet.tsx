import React, { useMemo, useState } from "react";
import { Minus, Plus, XCircle, Loader2, MapPin, CheckCircle2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { CartItem } from "@/features/diner-mode/DinerModeStore";
import { DiscoveryBusinessProfile } from "@/models/discovery/DiscoveryBusinessProfile";
import { useSubmitOrder } from "@/features/discovery/useDiscovery";
import { getTableCookie } from "@/utils/cookies";
import { getPublicOrderingAvailability } from "@/lib/publicOrderingAvailability";
import { getDistanceInMeters } from "@/lib/locationUtils";
import { formatCurrency } from "@/lib/formatCurrency";
import { toast } from "sonner";

interface Props {
    open: boolean;
    onClose: () => void;
    business: DiscoveryBusinessProfile;
    cart: CartItem[];
    removeFromCart: (index: number) => void;
    updateCartItemQuantity: (index: number, delta: number) => void;
    clearCart: () => void;
    // KAN-124 follow-up: the floating cart button that opened this sheet — focus returns
    // there on close (Escape, X, or the "Order Received" dialog's Close button), via
    // onCloseAutoFocus rather than a manual .focus() call, since Radix runs its own focus
    // restoration on close too and a manual call from onClose can lose that race.
    returnFocusRef?: React.RefObject<HTMLElement | null>;
}

type OrderType = "dine_in" | "takeaway";

// A real multi-item cart + checkout for the public business page (KAN-101), replacing
// the old one-item "Place Order: <item>" dialog. Reuses the same create-order endpoint
// Diner Mode uses (useSubmitOrder -> POST /discovery/businesses/:id/orders), which already
// supports multiple items, per-item notes, and both order types server-side.
export const BusinessOrderCartSheet: React.FC<Props> = ({
    open,
    onClose,
    business,
    cart,
    removeFromCart,
    updateCartItemQuantity,
    clearCart,
    returnFocusRef,
}) => {
    const { t, i18n } = useTranslation("feed");
    const currency = business.currency || "EUR";

    const onCloseAutoFocus = (e: Event) => {
        if (!returnFocusRef?.current) return;
        e.preventDefault();
        returnFocusRef.current.focus();
    };

    // Dine-in only makes sense here if this guest actually scanned this business's table
    // QR (the same proof assertTableAccessProven requires server-side) — there's no other
    // way to know which table they're at from this page.
    const tableCookie = useMemo(() => getTableCookie(), []);
    const hasTableContext = tableCookie?.businessId === business.id;
    // KAN-154: a locked (over plan limit) business is rejected server-side
    // regardless of allowOrders — gate the same way BusinessDetailsMenu does.
    const { canDineIn, canTakeaway } = getPublicOrderingAvailability({
        allowOrders: business.allowOrders && !business.isLocked,
        allowTableOrdering: business.allowTableOrdering,
        allowTakeawayOrdering: business.allowTakeawayOrdering,
        hasTableContext,
    });

    const [orderType, setOrderType] = useState<OrderType>(canDineIn ? "dine_in" : "takeaway");
    const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
    const [locationError, setLocationError] = useState<string | null>(null);
    const [isLocating, setIsLocating] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);

    const submitOrder = useSubmitOrder(business.id);

    const subtotal = cart.reduce((sum, item) => sum + item.lineTotal, 0);

    const handleLocate = () => {
        setIsLocating(true);
        setLocationError(null);
        if (!navigator.geolocation) {
            setLocationError(t("business_page.order_modal.geolocation_unsupported"));
            setIsLocating(false);
            return;
        }
        navigator.geolocation.getCurrentPosition(
            (position) => {
                setLocation({ lat: position.coords.latitude, lng: position.coords.longitude });
                setIsLocating(false);
            },
            () => {
                setLocationError(t("business_page.order_modal.location_error"));
                setIsLocating(false);
            },
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
        );
    };

    const handleSubmit = async () => {
        if (cart.length === 0) return;

        if (business.allowOnlyNearbyOrders) {
            if (!location) {
                handleLocate();
                return;
            }
            if (business.location && business.location.coordinates?.length >= 2) {
                const businessLon = business.location.coordinates[0];
                const businessLat = business.location.coordinates[1];
                const dist = getDistanceInMeters(location.lat, location.lng, businessLat, businessLon);
                const maxDist = business.maxOrderDistanceMeters || 500;
                if (dist > maxDist) {
                    setLocationError(t("business_page.order_modal.too_far", { maxDist: Math.round(maxDist), dist: Math.round(dist) }));
                    return;
                }
            }
        }

        try {
            await submitOrder.mutateAsync({
                type: orderType,
                tableId: orderType === "dine_in" ? tableCookie?.tableId : undefined,
                tableToken: orderType === "dine_in" ? tableCookie?.qrToken : undefined,
                items: cart.map((item) => ({
                    menuItemId: item.menuItemId,
                    variantId: item.variantId,
                    quantity: item.quantity,
                    modifiers: item.modifiers.map((m) => ({ modifierItemId: m.modifierItemId })),
                    notes: item.notes || undefined,
                })),
                lat: location?.lat,
                lng: location?.lng,
            });
            setIsSuccess(true);
            clearCart();
        } catch (error: any) {
            toast.error(error.response?.data?.message ?? t("business_page.order_modal.order_failed", "Failed to place order. Please try again."));
        }
    };

    const handleClose = () => {
        setIsSuccess(false);
        onClose();
    };

    // Mirrors BusinessDetailsMenu's tableOnlyNoTableContext gate: if neither order type is
    // actually valid right now (e.g. the business later switched to table-only after items
    // were already in the cart), there is nothing a submit here could succeed at (KAN-102).
    const noValidOrderType = !canDineIn && !canTakeaway;
    const canSubmit = cart.length > 0 && !noValidOrderType && !submitOrder.isPending && (business.allowOnlyNearbyOrders ? !!location : true);

    if (isSuccess) {
        return (
            <Sheet open={open} onOpenChange={(val) => !val && handleClose()}>
                <SheetContent side="bottom" className="rounded-t-2xl text-center py-10" onCloseAutoFocus={onCloseAutoFocus}>
                    <div className="flex flex-col items-center gap-4">
                        <div className="h-16 w-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center">
                            <CheckCircle2 size={40} />
                        </div>
                        <div className="space-y-2">
                            <h2 className="text-2xl font-bold">{t("business_page.order_modal.order_received_title")}</h2>
                            <p className="text-muted-foreground">
                                {business.requireOrderConfirmation
                                    ? t("business_page.order_modal.order_pending_confirmation")
                                    : t("business_page.order_modal.order_placed_success")}
                            </p>
                        </div>
                        <Button onClick={handleClose} className="mt-4">
                            {t("business_page.order_modal.close_button")}
                        </Button>
                    </div>
                </SheetContent>
            </Sheet>
        );
    }

    return (
        <Sheet open={open} onOpenChange={(val) => !val && onClose()}>
            <SheetContent side="bottom" className="rounded-t-2xl max-h-[90dvh] overflow-y-auto overflow-x-hidden px-4 pb-[max(1rem,env(safe-area-inset-bottom))]" onCloseAutoFocus={onCloseAutoFocus}>
                <SheetHeader className="text-left px-0">
                    <SheetTitle className="text-xl">{t("business_page.order_modal.cart_heading", "Your order")}</SheetTitle>
                </SheetHeader>

                {cart.length === 0 ? (
                    <p className="text-sm text-muted-foreground py-8 text-center">
                        {t("business_page.order_modal.cart_empty", "Your cart is empty.")}
                    </p>
                ) : (
                    <div className="divide-y mt-2">
                        {cart.map((item, index) => (
                            <div key={index} className="py-3 flex justify-between items-start gap-2">
                                <div className="min-w-0 flex-1">
                                    <p className="text-base font-medium">{item.name}</p>
                                    {item.variantName && (
                                        <p className="text-sm text-muted-foreground">{item.variantName}</p>
                                    )}
                                    {item.modifiers.length > 0 && (
                                        <p className="text-sm text-muted-foreground">
                                            + {item.modifiers.map((m) => m.name).join(", ")}
                                        </p>
                                    )}
                                    {item.notes && (
                                        <p className="text-sm text-muted-foreground italic">{item.notes}</p>
                                    )}
                                    <div className="flex items-center gap-1.5 mt-2 border rounded-full w-fit px-1 bg-background shadow-sm">
                                        <button
                                            onClick={() => updateCartItemQuantity(index, -1)}
                                            disabled={item.quantity <= 1}
                                            aria-label={t("business_page.order_modal.decrease_quantity_aria", { item: item.name })}
                                            className="w-10 h-10 flex items-center justify-center rounded-full text-muted-foreground hover:bg-muted disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
                                        >
                                            <Minus className="w-3.5 h-3.5" />
                                        </button>
                                        <span className="text-sm font-semibold w-5 text-center">{item.quantity}</span>
                                        <button
                                            onClick={() => updateCartItemQuantity(index, 1)}
                                            aria-label={t("business_page.order_modal.increase_quantity_aria", { item: item.name })}
                                            className="w-10 h-10 flex items-center justify-center rounded-full text-muted-foreground hover:bg-muted transition-colors"
                                        >
                                            <Plus className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                </div>
                                <div className="flex flex-col items-end gap-2 shrink-0">
                                    <span className="text-base font-medium">{formatCurrency(item.lineTotal, currency, i18n.language)}</span>
                                    <button
                                        onClick={() => removeFromCart(index)}
                                        aria-label={t("business_page.order_modal.remove_item_aria", { item: item.name })}
                                        className="text-muted-foreground hover:text-destructive transition-colors p-2 -m-2"
                                    >
                                        <XCircle className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {cart.length > 0 && (
                    <>
                        <Separator className="my-4" />

                        {canDineIn && canTakeaway && (
                            <div className="mb-4">
                                <Label className="text-sm font-semibold mb-2 block">{t("business_page.order_modal.order_type_label")}</Label>
                                <RadioGroup value={orderType} onValueChange={(v) => setOrderType(v as OrderType)} className="flex gap-4">
                                    <div className="flex items-center gap-2">
                                        <RadioGroupItem value="dine_in" id="order-type-dine-in" />
                                        <Label htmlFor="order-type-dine-in" className="cursor-pointer font-normal">
                                            {t("business_page.order_modal.dine_in")}
                                        </Label>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <RadioGroupItem value="takeaway" id="order-type-takeaway" />
                                        <Label htmlFor="order-type-takeaway" className="cursor-pointer font-normal">
                                            {t("business_page.order_modal.takeaway")}
                                        </Label>
                                    </div>
                                </RadioGroup>
                            </div>
                        )}

                        {noValidOrderType && (
                            <div className="flex items-start gap-3 p-4 bg-muted rounded-lg border border-border mb-4" role="status">
                                <MapPin className="text-muted-foreground mt-1 shrink-0" size={18} />
                                <p className="text-sm text-muted-foreground">
                                    {t("business_page.menu.table_only_ordering_notice", "Ordering here is only available by scanning the QR code on your table.")}
                                </p>
                            </div>
                        )}

                        {!noValidOrderType && business.allowOnlyNearbyOrders && orderType === "takeaway" && (
                            <div className="space-y-3 p-4 bg-muted rounded-lg border border-border mb-4">
                                <div className="flex items-start gap-3">
                                    <MapPin className="text-primary mt-1 shrink-0" size={18} />
                                    <div className="space-y-1">
                                        <p className="text-sm font-bold">{t("business_page.order_modal.location_required_title")}</p>
                                        <p className="text-xs text-muted-foreground">{t("business_page.order_modal.location_required_desc")}</p>
                                    </div>
                                </div>
                                {!location ? (
                                    <Button variant="secondary" size="sm" className="w-full mt-2" onClick={handleLocate} disabled={isLocating}>
                                        {isLocating ? <Loader2 className="animate-spin mr-2" size={14} /> : null}
                                        {t("business_page.order_modal.verify_location_button")}
                                    </Button>
                                ) : (
                                    <div className="flex items-center gap-2 text-xs text-green-600 font-medium bg-green-50 px-3 py-2 rounded-md border border-green-100">
                                        <CheckCircle2 size={14} />
                                        {t("business_page.order_modal.location_verified")}
                                    </div>
                                )}
                                {locationError && <p className="text-xs text-destructive mt-1">{locationError}</p>}
                            </div>
                        )}

                        <div className="flex items-center justify-between mb-4">
                            <span className="text-sm text-muted-foreground">{t("business_page.order_modal.subtotal", "Subtotal")}</span>
                            <span className="text-base font-bold">{formatCurrency(subtotal, currency, i18n.language)}</span>
                        </div>

                        <Button
                            className="w-full rounded-full h-12 text-base font-semibold shadow-md shadow-primary/25"
                            onClick={handleSubmit}
                            disabled={!canSubmit}
                        >
                            {submitOrder.isPending && <Loader2 className="animate-spin mr-2 h-4 w-4" />}
                            {t("business_page.order_modal.confirm_order_button", { price: formatCurrency(subtotal, currency, i18n.language) })}
                        </Button>
                    </>
                )}
            </SheetContent>
        </Sheet>
    );
};
