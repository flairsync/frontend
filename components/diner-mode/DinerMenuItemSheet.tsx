import React, { useState, useMemo } from 'react';
import { Minus, Plus, AlertTriangle, UtensilsCrossed } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import { BusinessMenuItem } from '@/models/business/menu/BusinessMenuItem';
import { useDinerModeStore, CartItem } from '@/features/diner-mode/DinerModeStore';
import { formatCurrency } from '@/lib/formatCurrency';

interface DinerMenuItemSheetProps {
    item: BusinessMenuItem | null;
    onClose: () => void;
    currency: string;
    // Defaults to Diner Mode's own cart store; the public business page
    // passes its own handler to add into a page-local cart instead (KAN-101).
    onAdd?: (item: CartItem) => void;
    // KAN-124 follow-up: the element to return focus to once this sheet closes (Escape,
    // X, or "Add to order"). Radix's Dialog only restores focus automatically when it
    // opened via its own Trigger — this opens via controlled `item` state instead, so
    // without this it drops focus to <body>. Handled as onCloseAutoFocus on the Content,
    // not a manual .focus() call in onClose, because Radix runs its own (no-op here)
    // focus restoration on close too; calling .focus() from onClose races against that
    // and can lose. onCloseAutoFocus runs at the exact point in Radix's close sequence
    // meant for this and lets us preventDefault() its own behavior.
    returnFocusRef?: React.RefObject<HTMLElement | null>;
}

export default function DinerMenuItemSheet({ item, onClose, currency, onAdd, returnFocusRef }: DinerMenuItemSheetProps) {
    const { t, i18n } = useTranslation('diner');
    const { addToCart } = useDinerModeStore();
    const handleAddToCart = onAdd ?? addToCart;

    const [quantity, setQuantity] = useState(1);
    const [selectedVariantId, setSelectedVariantId] = useState<string>('');
    const [selectedModifiers, setSelectedModifiers] = useState<Record<string, Set<string>>>({});
    const [notes, setNotes] = useState('');

    const hasVariants = (item?.variants?.length ?? 0) > 0;
    const hasModifiers = (item?.modifierGroups?.length ?? 0) > 0;

    const selectedVariant = useMemo(
        () => item?.variants?.find((v) => v.id === selectedVariantId) ?? null,
        [item, selectedVariantId]
    );

    const basePrice = selectedVariant ? selectedVariant.price : (item?.price ?? 0);
    const modifierTotal = useMemo(() => {
        let total = 0;
        Object.values(selectedModifiers).forEach((modSet) => {
            modSet.forEach((modId) => {
                item?.modifierGroups?.forEach((group) => {
                    const found = group.items.find((i) => i.id === modId);
                    if (found) total += found.price;
                });
            });
        });
        return total;
    }, [selectedModifiers, item]);

    const unitPrice = basePrice + modifierTotal;
    const lineTotal = unitPrice * quantity;

    const unsatisfiedGroups = (item?.modifierGroups ?? []).filter(
        (group) => group.minSelections > 0 && (selectedModifiers[group.id]?.size ?? 0) < group.minSelections,
    );

    const handleToggleModifier = (groupId: string, modId: string | null, mode: 'single' | 'multiple', maxSelections?: number) => {
        setSelectedModifiers((prev) => {
            const groupSet = new Set(prev[groupId] ?? []);
            if (mode === 'single') {
                return { ...prev, [groupId]: modId ? new Set([modId]) : new Set() };
            }
            if (!modId) return prev;
            if (groupSet.has(modId)) {
                groupSet.delete(modId);
            } else {
                if (maxSelections && maxSelections > 0 && groupSet.size >= maxSelections) return prev;
                groupSet.add(modId);
            }
            return { ...prev, [groupId]: groupSet };
        });
    };

    const handleAdd = () => {
        if (!item || unsatisfiedGroups.length > 0) return;

        const flatModifiers: CartItem['modifiers'] = [];
        Object.entries(selectedModifiers).forEach(([, modSet]) => {
            modSet.forEach((modId) => {
                item.modifierGroups?.forEach((group) => {
                    const found = group.items.find((i) => i.id === modId);
                    if (found) flatModifiers.push({ modifierItemId: found.id, name: found.name, price: found.price });
                });
            });
        });

        const cartItem: CartItem = {
            menuItemId: item.id,
            name: item.name,
            basePrice: item.price,
            quantity,
            variantId: selectedVariant?.id,
            variantName: selectedVariant?.name,
            modifiers: flatModifiers,
            notes,
            lineTotal,
        };

        handleAddToCart(cartItem);
        onClose();

        setQuantity(1);
        setSelectedVariantId('');
        setSelectedModifiers({});
        setNotes('');
    };

    return (
        <Sheet open={!!item} onOpenChange={(open) => { if (!open) onClose(); }}>
            <SheetContent
                side="bottom"
                className="rounded-t-2xl max-h-[90dvh] overflow-y-auto pb-[max(1rem,env(safe-area-inset-bottom))]"
                onCloseAutoFocus={(e) => {
                    if (!returnFocusRef?.current) return;
                    e.preventDefault();
                    returnFocusRef.current.focus();
                }}
            >
                {item && (
                    <>
                        {item.media?.[0]?.url ? (
                            <img
                                src={item.media[0].url}
                                alt={item.name}
                                className="w-full h-48 object-cover rounded-t-2xl -mb-4"
                            />
                        ) : (
                            <div className="w-full h-48 rounded-t-2xl -mb-4 bg-muted flex items-center justify-center">
                                <UtensilsCrossed className="w-10 h-10 text-muted-foreground/50" />
                            </div>
                        )}
                        <SheetHeader className="text-left pb-2">
                            <SheetTitle className="text-xl">{item.name}</SheetTitle>
                            {item.description && (
                                <p className="text-sm text-muted-foreground">{item.description}</p>
                            )}
                            {item.allergies && item.allergies.length > 0 && (
                                <p className="text-xs font-medium text-amber-600 flex items-start gap-1.5">
                                    <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                                    <span>{t('menu_tab.contains_allergens')}: {item.allergies.map((a) => a.name).join(', ')}</span>
                                </p>
                            )}
                            {item.isBundle && item.bundleComponentDetails && item.bundleComponentDetails.length > 0 && (
                                <p className="text-xs text-muted-foreground">
                                    {t('menu_tab.includes_label')}: {item.bundleComponentDetails.map((c) => `${c.name} ×${c.quantity}`).join(', ')}
                                </p>
                            )}
                            <p className="text-base font-semibold text-primary">
                                {formatCurrency(item.price, currency, i18n.language)}
                            </p>
                        </SheetHeader>

                        <div className="space-y-5 mt-4 px-4">
                            {hasVariants && (
                                <div>
                                    <p className="text-base font-semibold mb-2">{t('menu_item_sheet.choose_variant')}</p>
                                    <RadioGroup
                                        value={selectedVariantId}
                                        onValueChange={setSelectedVariantId}
                                        className="space-y-2"
                                    >
                                        {item.variants!.map((v) => (
                                            <div
                                                key={v.id}
                                                className={cn(
                                                    "flex items-center justify-between rounded-xl border px-3 py-2.5 transition-colors",
                                                    selectedVariantId === v.id ? "border-primary bg-primary/5" : "border-border"
                                                )}
                                            >
                                                <div className="flex items-center gap-2">
                                                    <RadioGroupItem value={v.id} id={`variant-${v.id}`} />
                                                    <Label htmlFor={`variant-${v.id}`} className="cursor-pointer font-normal">
                                                        {v.name}
                                                    </Label>
                                                </div>
                                                <span className="text-sm text-muted-foreground">{formatCurrency(v.price, currency, i18n.language)}</span>
                                            </div>
                                        ))}
                                    </RadioGroup>
                                </div>
                            )}

                            {hasModifiers && item.modifierGroups!.map((group) => {
                                const isRequired = group.minSelections > 0;
                                const isUnsatisfied = isRequired && (selectedModifiers[group.id]?.size ?? 0) < group.minSelections;
                                return (
                                <div key={group.id}>
                                    <div className="flex items-center justify-between mb-2">
                                        <p className="text-base font-semibold">
                                            {group.name}
                                            {isRequired && <span className="text-destructive ml-1">*</span>}
                                        </p>
                                        <span className={`text-xs capitalize ${isUnsatisfied ? 'text-destructive font-medium' : 'text-muted-foreground'}`}>
                                            {isUnsatisfied
                                                ? t('menu_item_sheet.min_selections_hint', { count: group.minSelections })
                                                : group.selectionMode === 'single'
                                                    ? t('menu_item_sheet.choose_one')
                                                    : t('menu_item_sheet.choose_up_to', { count: group.maxSelections })}
                                        </span>
                                    </div>
                                    <div className="space-y-2">
                                        {group.selectionMode === 'single' ? (
                                            <RadioGroup
                                                value={selectedModifiers[group.id]?.size ? [...selectedModifiers[group.id]][0] : 'none'}
                                                onValueChange={(val) => handleToggleModifier(group.id, val === 'none' ? null : val, 'single')}
                                            >
                                                {!isRequired && (
                                                    <div
                                                        className={cn(
                                                            "flex items-center justify-between rounded-xl border px-3 py-2.5 transition-colors",
                                                            (selectedModifiers[group.id]?.size ?? 0) === 0 ? "border-primary bg-primary/5" : "border-border"
                                                        )}
                                                    >
                                                        <div className="flex items-center gap-2">
                                                            <RadioGroupItem value="none" id={`mod-none-${group.id}`} />
                                                            <Label htmlFor={`mod-none-${group.id}`} className="cursor-pointer font-normal">
                                                                {t('menu_item_sheet.none')}
                                                            </Label>
                                                        </div>
                                                    </div>
                                                )}
                                                {group.items.map((mod) => {
                                                    const isSelected = selectedModifiers[group.id]?.has(mod.id) ?? false;
                                                    return (
                                                    <div
                                                        key={mod.id}
                                                        className={cn(
                                                            "flex items-center justify-between rounded-xl border px-3 py-2.5 transition-colors",
                                                            isSelected ? "border-primary bg-primary/5" : "border-border"
                                                        )}
                                                    >
                                                        <div className="flex items-center gap-2">
                                                            <RadioGroupItem value={mod.id} id={`mod-${mod.id}`} />
                                                            <Label htmlFor={`mod-${mod.id}`} className="cursor-pointer font-normal">
                                                                {mod.name}
                                                            </Label>
                                                        </div>
                                                        {mod.price > 0 && (
                                                            <span className="text-sm text-muted-foreground">+{formatCurrency(mod.price, currency, i18n.language)}</span>
                                                        )}
                                                    </div>
                                                    );
                                                })}
                                            </RadioGroup>
                                        ) : (
                                            group.items.map((mod) => {
                                                const isSelected = selectedModifiers[group.id]?.has(mod.id) ?? false;
                                                const selectedCount = selectedModifiers[group.id]?.size ?? 0;
                                                const isDisabled = !isSelected && group.maxSelections > 0 && selectedCount >= group.maxSelections;
                                                return (
                                                    <div
                                                        key={mod.id}
                                                        className={cn(
                                                            "flex items-center justify-between rounded-xl border px-3 py-2.5 transition-colors",
                                                            isSelected ? "border-primary bg-primary/5" : "border-border",
                                                            isDisabled && "opacity-50"
                                                        )}
                                                    >
                                                        <div className="flex items-center gap-2">
                                                            <Checkbox
                                                                id={`mod-${mod.id}`}
                                                                checked={isSelected}
                                                                disabled={isDisabled}
                                                                onCheckedChange={() => handleToggleModifier(group.id, mod.id, 'multiple', group.maxSelections)}
                                                            />
                                                            <Label htmlFor={`mod-${mod.id}`} className={`cursor-pointer font-normal ${isDisabled ? 'cursor-not-allowed' : ''}`}>
                                                                {mod.name}
                                                            </Label>
                                                        </div>
                                                        {mod.price > 0 && (
                                                            <span className="text-sm text-muted-foreground">+{formatCurrency(mod.price, currency, i18n.language)}</span>
                                                        )}
                                                    </div>
                                                );
                                            })
                                        )}
                                    </div>
                                </div>
                                );
                            })}

                            <div>
                                <p className="text-sm font-semibold mb-2">{t('menu_item_sheet.special_instructions')}</p>
                                <Textarea
                                    placeholder={t('menu_item_sheet.special_instructions_placeholder')}
                                    value={notes}
                                    onChange={(e) => setNotes(e.target.value)}
                                    className="rounded-xl resize-none text-sm"
                                    rows={2}
                                />
                            </div>
                        </div>

                        <Separator className="my-5" />

                        <div className="flex items-center gap-4 px-4">
                            <div className="flex items-center gap-2 border rounded-full px-2 bg-background shadow-sm">
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="rounded-full h-11 w-11"
                                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                                    aria-label={t('menu_item_sheet.decrease_quantity')}
                                >
                                    <Minus className="w-4 h-4" />
                                </Button>
                                <span className="text-base font-semibold w-6 text-center">{quantity}</span>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="rounded-full h-11 w-11"
                                    onClick={() => setQuantity((q) => q + 1)}
                                    aria-label={t('menu_item_sheet.increase_quantity')}
                                >
                                    <Plus className="w-4 h-4" />
                                </Button>
                            </div>

                            <Button
                                className="flex-1 rounded-full h-11 text-base font-semibold shadow-md shadow-primary/25"
                                onClick={handleAdd}
                                disabled={(hasVariants && !selectedVariantId) || unsatisfiedGroups.length > 0}
                            >
                                {t('menu_item_sheet.add_to_order', { price: formatCurrency(lineTotal, currency, i18n.language) })}
                            </Button>
                        </div>
                    </>
                )}
            </SheetContent>
        </Sheet>
    );
}
