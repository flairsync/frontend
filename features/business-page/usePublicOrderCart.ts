import { useCallback, useMemo, useState } from "react";
import { CartItem } from "@/features/diner-mode/DinerModeStore";

// A page-local equivalent of DinerModeStore's cart (KAN-101) — the public business
// page isn't a diner-mode session (no scanned table, no guest-order lifecycle), so
// it gets its own cart state instead of reusing that singleton store.
export function usePublicOrderCart() {
    const [cart, setCart] = useState<CartItem[]>([]);

    const addToCart = useCallback((item: CartItem) => {
        setCart((prev) => [...prev, item]);
    }, []);

    const removeFromCart = useCallback((index: number) => {
        setCart((prev) => prev.filter((_, i) => i !== index));
    }, []);

    const updateCartItemQuantity = useCallback((index: number, delta: number) => {
        setCart((prev) =>
            prev.map((item, i) => {
                if (i !== index) return item;
                const unitPrice = item.basePrice + item.modifiers.reduce((sum, m) => sum + m.price, 0);
                const quantity = Math.max(1, item.quantity + delta);
                return { ...item, quantity, lineTotal: unitPrice * quantity };
            }),
        );
    }, []);

    const clearCart = useCallback(() => setCart([]), []);

    const cartItemCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);
    const cartTotal = useMemo(() => cart.reduce((sum, item) => sum + item.lineTotal, 0), [cart]);

    return { cart, addToCart, removeFromCart, updateCartItemQuantity, clearCart, cartItemCount, cartTotal };
}
