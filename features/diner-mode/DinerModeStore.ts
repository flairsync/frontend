import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { BusinessMenuItem } from '@/models/business/menu/BusinessMenuItem';

export interface CartItem {
    menuItemId: string;
    name: string;
    basePrice: number;
    quantity: number;
    variantId?: string;
    variantName?: string;
    modifiers: { modifierItemId: string; name: string; price: number }[];
    notes: string;
    lineTotal: number;
}

interface DinerModeState {
    cart: CartItem[];
    selectedItem: BusinessMenuItem | null;
    orderReadyId: string | null;
    scannedTableId: string | null;
    // Proof the current scannedTableId really came from scanning that table's QR —
    // see ScannedTable in utils/cookies.ts. Cleared together with scannedTableId
    // (they only ever mean anything as a pair).
    scannedTableToken: string | null;
    guestOrderId: string | null;
    // Set when the diner explicitly chose to start fresh at a newly-scanned table
    // instead of continuing an open order found at a different table (KAN-104) —
    // every "which order is mine" lookup must treat this order id as not-mine for
    // the rest of the session, rather than silently keep joining it.
    dismissedOrderId: string | null;
    // Which business the persisted cart/dismissedOrderId above actually belong to —
    // the bottom nav (menu/order/loyalty tabs) does a full page navigation, which
    // recreates this store from sessionStorage on every tab switch (KAN-105), so
    // without this guard a cart built up for one business could resurface for
    // another business visited later in the same tab/session.
    scopedBusinessId: string | null;

    openItemSheet: (item: BusinessMenuItem) => void;
    closeItemSheet: () => void;
    addToCart: (item: CartItem) => void;
    removeFromCart: (index: number) => void;
    updateCartItemQuantity: (index: number, delta: number) => void;
    clearCart: () => void;
    cartItemCount: () => number;
    cartTotal: () => number;
    setOrderReadyId: (id: string | null) => void;
    setScannedTableId: (id: string | null, token?: string | null) => void;
    setGuestOrderId: (id: string | null) => void;
    setDismissedOrderId: (id: string | null) => void;
    // Called on every Diner Mode layout mount (i.e. on every full-page nav between
    // tabs too). No-ops when already scoped to this business; otherwise resets the
    // per-visit state a stale business's cart/dismissal shouldn't carry into.
    ensureBusinessScope: (businessId: string) => void;
}

export const useDinerModeStore = create<DinerModeState>()(
    persist(
        (set, get) => ({
            cart: [],
            selectedItem: null,
            orderReadyId: null,
            scannedTableId: null,
            scannedTableToken: null,
            guestOrderId: null,
            dismissedOrderId: null,
            scopedBusinessId: null,

            openItemSheet: (item) => set({ selectedItem: item }),
            closeItemSheet: () => set({ selectedItem: null }),

            addToCart: (item) => set((state) => ({ cart: [...state.cart, item] })),

            removeFromCart: (index) =>
                set((state) => ({ cart: state.cart.filter((_, i) => i !== index) })),

            // Recomputes lineTotal from the item's own unit price (base + modifiers) rather than
            // scaling the existing lineTotal, so repeated +/- taps can't drift from floating-point
            // round-tripping.
            updateCartItemQuantity: (index, delta) =>
                set((state) => ({
                    cart: state.cart.map((item, i) => {
                        if (i !== index) return item;
                        const unitPrice = item.basePrice + item.modifiers.reduce((sum, m) => sum + m.price, 0);
                        const quantity = Math.max(1, item.quantity + delta);
                        return { ...item, quantity, lineTotal: unitPrice * quantity };
                    }),
                })),

            clearCart: () => set({ cart: [] }),

            cartItemCount: () =>
                get().cart.reduce((sum, item) => sum + item.quantity, 0),

            cartTotal: () =>
                get().cart.reduce((sum, item) => sum + item.lineTotal, 0),

            setOrderReadyId: (id) => set({ orderReadyId: id }),

            setScannedTableId: (id, token) => set({ scannedTableId: id, scannedTableToken: id ? (token ?? null) : null }),

            setGuestOrderId: (id) => set({ guestOrderId: id }),

            setDismissedOrderId: (id) => set({ dismissedOrderId: id }),

            ensureBusinessScope: (businessId) => {
                if (get().scopedBusinessId === businessId) return;
                set({
                    cart: [],
                    selectedItem: null,
                    orderReadyId: null,
                    dismissedOrderId: null,
                    scopedBusinessId: businessId,
                });
            },
        }),
        {
            name: 'fs-diner-mode-store',
            // sessionStorage, not localStorage — this is scoped to one dining visit
            // (cart/dismissal choice), same lifetime intent as the table/order cookies
            // in utils/cookies.ts, not something that should survive closing the tab.
            storage: createJSONStorage(() => sessionStorage),
            partialize: (state) => ({
                cart: state.cart,
                dismissedOrderId: state.dismissedOrderId,
                scopedBusinessId: state.scopedBusinessId,
            }),
        },
    ),
);
