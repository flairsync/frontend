"use client";
import React, { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import * as AccordionPrimitive from "@radix-ui/react-accordion";
import {
    Accordion,
    AccordionContent,
    AccordionItem,
} from "@/components/ui/accordion";
import { Card, CardContent } from "@/components/ui/card";
import {
    Coffee,
    Sandwich,
    Salad,
    GlassWater,
    Pizza,
    CupSoda,
    ChevronRight,
    ChevronDown,
    Search,
    Utensils,
    Info
} from "lucide-react";
import { Input } from "../ui/input";
import { Button } from "../ui/button";
import { BusinessMenu } from "@/models/business/menu/BusinessMenu";
import { Badge } from "../ui/badge";

import { ShoppingCart } from "lucide-react";
import { BusinessMenuItem } from "@/models/business/menu/BusinessMenuItem";
import { DiscoveryBusinessProfile } from "@/models/discovery/DiscoveryBusinessProfile";
import { formatCurrency } from "@/lib/formatCurrency";
import DinerMenuItemSheet from "@/components/diner-mode/DinerMenuItemSheet";
import { BusinessOrderCartSheet } from "./BusinessOrderCartSheet";
import { usePublicOrderCart } from "@/features/business-page/usePublicOrderCart";
import { getTableCookie } from "@/utils/cookies";
import { getPublicOrderingAvailability } from "@/lib/publicOrderingAvailability";

interface BusinessDetailsMenuProps {
    menu: BusinessMenu;
    business: DiscoveryBusinessProfile;
}

// Map category names to icons since we don't have an icon prop in the model
const getCategoryIcon = (name: string) => {
    const lowerName = name.toLowerCase();
    if (lowerName.includes('coffee') || lowerName.includes('drink')) return <Coffee size={20} />;
    if (lowerName.includes('sandwich') || lowerName.includes('breakfast')) return <Sandwich size={20} />;
    if (lowerName.includes('salad')) return <Salad size={20} />;
    if (lowerName.includes('juice')) return <GlassWater size={20} />;
    if (lowerName.includes('pizza')) return <Pizza size={20} />;
    if (lowerName.includes('soda')) return <CupSoda size={20} />;
    return <Utensils size={20} />;
};

const BusinessDetailsMenu: React.FC<BusinessDetailsMenuProps> = ({ menu, business }) => {
    const { t, i18n } = useTranslation("feed");
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedItem, setSelectedItem] = useState<BusinessMenuItem | null>(null);
    const [isCartOpen, setIsCartOpen] = useState(false);
    const itemTriggerRef = useRef<HTMLButtonElement | null>(null);
    // The floating cart button unmounts while the cart sheet is open (`!isCartOpen` in
    // its render condition below) and remounts once isCartOpen flips back to false —
    // that remount happens in the same render as the sheet starting to close, well
    // before BusinessOrderCartSheet's onCloseAutoFocus fires at the end of the close
    // animation, so the ref is already populated by the time it runs.
    const cartTriggerRef = useRef<HTMLButtonElement | null>(null);
    const cart = usePublicOrderCart();

    // Dine-in is only offered here if this guest actually scanned this business's
    // table QR (see BusinessOrderCartSheet); otherwise takeaway is the only option
    // (KAN-73/KAN-92's same bug, here on the public page) — either is enough to let
    // the "Add"/click-to-order affordance show (KAN-101).
    const hasTableContext = getTableCookie()?.businessId === business.id;
    // KAN-154: a locked (over plan limit) business keeps allowOrders as whatever the
    // owner last set it to — the server rejects orders for it regardless — so the
    // public page must gate on both, same as DiscoveryService's canOrder.
    const { canOrder: allowOrders, tableOnlyNoTableContext } = getPublicOrderingAvailability({
        allowOrders: business.allowOrders && !business.isLocked,
        allowTableOrdering: business.allowTableOrdering,
        allowTakeawayOrdering: business.allowTakeawayOrdering,
        hasTableContext,
    });
    // KAN-73: ordering being off entirely (as opposed to just "no table scanned yet",
    // handled by tableOnlyNoTableContext below) never told the guest why there's no
    // Add button at all.
    const orderingUnavailable = !business.allowOrders || business.isLocked;
    const categories = menu.getOrderedCategories();

    const filteredCategories = categories.map(cat => {
        const items = cat.items || [];
        return {
            ...cat,
            filteredItems: items.filter(item =>
                item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                (item.description && item.description.toLowerCase().includes(searchQuery.toLowerCase()))
            )
        }
    }).filter(cat => cat.filteredItems.length > 0);

    return (
        <section className="space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                <div className="space-y-1">
                    <h2 className="text-3xl font-bold tracking-tight">
                        {t("business_page.menu.section_title", "Discover Menu")}
                    </h2>
                    <p className="text-muted-foreground">{menu.description || t("business_page.menu.subtitle", "Handcrafted selections for every taste.")}</p>
                </div>

                <div className="relative max-w-xs w-full">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
                    <Input
                        placeholder={t("shared.actions.search_placeholder", "Search...")}
                        aria-label={t("business_page.menu.search_aria_label", "Search menu")}
                        className="pl-10 h-11 rounded-xl bg-card border-border/50 focus:ring-primary/20"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                </div>
            </div>

            {orderingUnavailable ? (
                <div className="flex items-start gap-3 p-4 bg-muted rounded-2xl border border-border/50" role="status">
                    <Info className="text-muted-foreground mt-0.5 shrink-0" size={18} />
                    <p className="text-sm text-muted-foreground">
                        {t("business_page.menu.ordering_unavailable_notice", "Online ordering isn't available here. Please order at the venue.")}
                    </p>
                </div>
            ) : tableOnlyNoTableContext && (
                <div className="flex items-start gap-3 p-4 bg-muted rounded-2xl border border-border/50" role="status">
                    <Info className="text-muted-foreground mt-0.5 shrink-0" size={18} />
                    <p className="text-sm text-muted-foreground">
                        {t("business_page.menu.table_only_ordering_notice", "Ordering here is only available by scanning the QR code on your table.")}
                    </p>
                </div>
            )}

            {filteredCategories.length > 0 ? (
                <Card className="border-border/50 shadow-2xl shadow-primary/5 rounded-[2rem] overflow-hidden">
                    <CardContent className="p-0">
                        <Accordion type="multiple" defaultValue={[categories[0]?.id]} className="divide-y divide-border/50">
                            {filteredCategories.map((category) => (
                                <AccordionItem key={category.id} value={category.id} className="border-none">
                                    {/* KAN-122: Radix's own AccordionTrigger wraps everything passed to it
                                        (including the "N items available" count below the name) inside an
                                        h3, so the count was structurally part of the heading element, not
                                        just its accessible name. asChild on the Header replaces that default
                                        h3 with a plain div, and a real <h3> is placed by hand around just
                                        the category name — the count stays visible in the same spot, as a
                                        sibling, outside the heading entirely. */}
                                    <AccordionPrimitive.Header asChild>
                                        <div className="flex">
                                            <AccordionPrimitive.Trigger
                                                className="flex flex-1 items-center gap-4 px-8 py-6 hover:cursor-pointer hover:bg-muted/50 transition-all [&[data-state=open]>svg]:rotate-180"
                                            >
                                                <div className="flex items-center gap-4 flex-1">
                                                    <div className="p-3 bg-muted rounded-2xl text-muted-foreground transition-all duration-300">
                                                        {getCategoryIcon(category.name)}
                                                    </div>
                                                    <div className="text-left">
                                                        <h3 className="text-lg font-bold block">
                                                            {category.name}
                                                        </h3>
                                                        <span className="text-xs text-muted-foreground font-medium uppercase tracking-wider">
                                                            {t("business_page.menu.items_count", { count: category.filteredItems.length })}
                                                        </span>
                                                    </div>
                                                </div>
                                                <ChevronDown className="h-4 w-4 shrink-0 transition-transform duration-200" />
                                            </AccordionPrimitive.Trigger>
                                        </div>
                                    </AccordionPrimitive.Header>

                                    <AccordionContent className="p-0">
                                        <div className="px-8 py-4 grid gap-4 border-t border-border/10">
                                            {category.filteredItems.map((item) => {
                                                const priceLabel = formatCurrency(item.price, business.currency || "EUR", i18n.language);
                                                // KAN-124: a real <button> (not a clickable div) so keyboard/screen-reader
                                                // users can reach and activate each item, not just mouse users. The
                                                // accessible name names both the item and its price, since the visible
                                                // "Add" badge alone wouldn't say which item it adds.
                                                return (
                                                    <button
                                                        key={item.id}
                                                        type="button"
                                                        disabled={!allowOrders}
                                                        aria-label={
                                                            allowOrders
                                                                ? t("business_page.menu.add_item_aria_label", "Add {{name}}, {{price}}", { name: item.name, price: priceLabel })
                                                                : undefined
                                                        }
                                                        className="group flex justify-between items-center p-4 rounded-2xl hover:bg-card hover:shadow-xl hover:shadow-primary/5 border border-transparent hover:border-border/50 transition-all w-full text-left disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                                                        onClick={(e) => {
                                                            if (allowOrders) {
                                                                // KAN-124 follow-up: these items open DinerMenuItemSheet via
                                                                // controlled `open` state, not a real Radix Dialog.Trigger —
                                                                // Radix's own focus-restore-on-close only knows about the
                                                                // latter, so without this it drops focus to <body>.
                                                                itemTriggerRef.current = e.currentTarget;
                                                                setSelectedItem(item);
                                                            }
                                                        }}
                                                    >
                                                        <div className="space-y-1 flex-1">
                                                            <div className="flex items-center gap-2">
                                                                <span className="font-bold text-foreground block">{item.name}</span>
                                                                {item.allergies && item.allergies.length > 0 && (
                                                                    <Badge variant="outline" className="h-5 px-1.5 border-amber-200 bg-amber-50 text-amber-700 text-[10px]">
                                                                        <Info size={10} className="mr-1" />
                                                                        {t("business_page.menu.allergy_badge", "Allergy Info")}
                                                                    </Badge>
                                                                )}
                                                            </div>
                                                            {item.description && (
                                                                <span className="text-sm text-muted-foreground line-clamp-1">{item.description}</span>
                                                            )}
                                                        </div>
                                                        <div className="flex items-center gap-4 ml-4">
                                                            <span className="font-black text-primary bg-primary/5 px-3 py-1 rounded-lg">
                                                                {priceLabel}
                                                            </span>
                                                            {allowOrders && (
                                                                <Badge
                                                                    variant="outline"
                                                                    className="h-8 px-3 border-primary/30 bg-primary/10 text-primary font-semibold gap-1 group-hover:bg-primary group-hover:text-primary-foreground transition-colors"
                                                                >
                                                                    {t("business_page.menu.add_button", "Add")}
                                                                    <ChevronRight size={14} />
                                                                </Badge>
                                                            )}
                                                        </div>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </AccordionContent>
                                </AccordionItem>
                            ))}
                        </Accordion>
                    </CardContent>
                </Card>
            ) : (
                <div className="py-20 text-center bg-card border border-dashed border-border rounded-[2rem]">
                    <p className="text-muted-foreground">{t("shared.messages.no_results_found", "No items found matching your search.")}</p>
                </div>
            )}

            <DinerMenuItemSheet
                item={selectedItem}
                onClose={() => setSelectedItem(null)}
                currency={business.currency || "EUR"}
                onAdd={cart.addToCart}
                returnFocusRef={itemTriggerRef}
            />

            <BusinessOrderCartSheet
                open={isCartOpen}
                onClose={() => setIsCartOpen(false)}
                business={business}
                cart={cart.cart}
                removeFromCart={cart.removeFromCart}
                updateCartItemQuantity={cart.updateCartItemQuantity}
                clearCart={cart.clearCart}
                returnFocusRef={cartTriggerRef}
            />

            {cart.cart.length > 0 && !isCartOpen && (
                // Stacked above DinerModeBanner's bottom-6 slot (KAN-103) — that banner and this
                // button have no shared state to detect each other's presence, so the button
                // always reserves the row above it rather than risk the two overlapping.
                <div className="fixed bottom-28 left-1/2 -translate-x-1/2 z-50">
                    <Button
                        ref={cartTriggerRef}
                        onClick={() => setIsCartOpen(true)}
                        className="rounded-full shadow-xl px-5 py-3.5 gap-3 text-base font-semibold h-auto"
                    >
                        <div className="relative">
                            <ShoppingCart className="w-4 h-4" />
                            <span className="absolute -top-2 -right-2 bg-white text-primary rounded-full w-4 h-4 text-[10px] font-bold flex items-center justify-center leading-none">
                                {cart.cartItemCount}
                            </span>
                        </div>
                        <span>{t("business_page.order_modal.cart_heading", "Your order")}</span>
                        <span className="opacity-80">·</span>
                        <span>{formatCurrency(cart.cartTotal, business.currency || "EUR", i18n.language)}</span>
                    </Button>
                </div>
            )}
        </section>
    );
};

export default BusinessDetailsMenu;

