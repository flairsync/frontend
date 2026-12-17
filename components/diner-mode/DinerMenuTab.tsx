import React, { useRef, useEffect, useState } from 'react';
import { Plus, AlertCircle, AlertTriangle, UtensilsCrossed } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { cn } from '@/lib/utils';
import { BusinessMenu } from '@/models/business/menu/BusinessMenu';
import { BusinessMenuItem } from '@/models/business/menu/BusinessMenuItem';
import { useDinerModeStore } from '@/features/diner-mode/DinerModeStore';
import { formatCurrency } from '@/lib/formatCurrency';
import DinerMenuItemSheet from './DinerMenuItemSheet';
import DinerCartFab from './DinerCartFab';

interface DinerMenuTabProps {
    menu: BusinessMenu;
    canOrder: boolean;
    currency: string;
}

export default function DinerMenuTab({ menu, canOrder, currency }: DinerMenuTabProps) {
    const { t } = useTranslation('diner');
    const { openItemSheet, selectedItem, closeItemSheet } = useDinerModeStore();
    const [activeCategoryId, setActiveCategoryId] = useState<string>('');
    const categoryRefs = useRef<Record<string, HTMLDivElement | null>>({});
    const scrollContainerRef = useRef<HTMLDivElement | null>(null);
    const isManualScrollRef = useRef(false);

    const categories = menu.getOrderedCategories().filter(
        (c) => (c.items?.length ?? 0) > 0
    );

    useEffect(() => {
        if (categories.length > 0 && !activeCategoryId) {
            setActiveCategoryId(categories[0].id);
        }
    }, [categories.length]);

    const scrollToCategory = (categoryId: string) => {
        const el = categoryRefs.current[categoryId];
        if (!el) return;
        isManualScrollRef.current = true;
        setActiveCategoryId(categoryId);
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setTimeout(() => { isManualScrollRef.current = false; }, 800);
    };

    useEffect(() => {
        const container = scrollContainerRef.current;
        if (!container) return;

        const observer = new IntersectionObserver(
            (entries) => {
                if (isManualScrollRef.current) return;
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        setActiveCategoryId(entry.target.id);
                    }
                });
            },
            { root: container, rootMargin: '-20% 0px -70% 0px', threshold: 0 }
        );

        Object.values(categoryRefs.current).forEach((el) => {
            if (el) observer.observe(el);
        });

        return () => observer.disconnect();
    }, [categories.length]);

    return (
        <div className="flex flex-col h-full">
            <div ref={scrollContainerRef} className="flex-1 overflow-y-auto pb-32">
                <div className="sticky top-0 z-30 bg-background border-b border-border/40 shadow-sm overflow-x-auto scrollbar-hide">
                    <div className="flex gap-1 px-4 py-2 w-max">
                        {categories.map((cat) => (
                            <button
                                key={cat.id}
                                onClick={() => scrollToCategory(cat.id)}
                                className={cn(
                                    "px-3.5 py-2.5 rounded-full text-sm font-medium whitespace-nowrap transition-all",
                                    activeCategoryId === cat.id
                                        ? "bg-primary text-primary-foreground shadow-md shadow-primary/25"
                                        : "text-muted-foreground hover:text-foreground hover:bg-muted"
                                )}
                            >
                                {cat.name}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="px-4 pt-6 pb-4 space-y-8">
                    {!canOrder && (
                        // The sticky category bar above (z-30, a positioned stacking context) paints
                        // above normal-flow content on any geometric overlap, even a few px — pt-4
                        // left just enough margin for that to happen at scroll 0 depending on the bar's
                        // actual rendered height (KAN-100). pt-6 gives real clearance instead of relying
                        // on an exact height match between the two.
                        <Alert>
                            <AlertCircle className="h-4 w-4" />
                            <AlertTitle>{t('menu_tab.ordering_unavailable_title')}</AlertTitle>
                            <AlertDescription>{t('menu_tab.ordering_unavailable_description')}</AlertDescription>
                        </Alert>
                    )}
                    {categories.map((category) => (
                        <div
                            key={category.id}
                            id={category.id}
                            ref={(el) => { categoryRefs.current[category.id] = el; }}
                        >
                            {/* KAN-142: a screen-reader user jumping by heading needs each
                                category to actually be one — this was a plain <h3> with no H1
                                above it on the page, so there was no heading structure at all. */}
                            <h2 className="text-base font-bold mb-3">{category.name}</h2>
                            <div className="space-y-3">
                                {category.items?.map((menuItem) => (
                                    <MenuItemCard
                                        key={menuItem.id}
                                        item={menuItem}
                                        canOrder={canOrder}
                                        currency={currency}
                                        onAdd={() => openItemSheet(menuItem)}
                                    />
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {canOrder && (
                <>
                    <DinerMenuItemSheet item={selectedItem} onClose={closeItemSheet} currency={currency} />
                    <DinerCartFab currency={currency} />
                </>
            )}
        </div>
    );
}

interface MenuItemCardProps {
    item: BusinessMenuItem;
    canOrder: boolean;
    currency: string;
    onAdd: () => void;
}

function MenuItemCard({ item, canOrder, currency, onAdd }: MenuItemCardProps) {
    const { t } = useTranslation('diner');
    const image = item.media?.[0]?.url;
    const isUnavailable = item.isActive === false;
    const isSelectable = canOrder && !isUnavailable;

    return (
        <div
            role={isSelectable ? "button" : undefined}
            tabIndex={isSelectable ? 0 : undefined}
            onClick={isSelectable ? onAdd : undefined}
            onKeyDown={isSelectable ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onAdd(); } } : undefined}
            className={cn(
                "flex gap-3 rounded-2xl border border-border/60 p-3 bg-card shadow-sm transition-all",
                isSelectable && "cursor-pointer active:scale-[0.98] active:shadow-none active:bg-muted/50",
                isUnavailable && "opacity-50 pointer-events-none"
            )}
        >
            {image ? (
                <img
                    src={image}
                    alt={item.name}
                    loading="lazy"
                    className="w-20 h-20 rounded-xl object-cover shrink-0"
                />
            ) : (
                <div className="w-20 h-20 rounded-xl shrink-0 bg-muted flex items-center justify-center">
                    <UtensilsCrossed className="w-7 h-7 text-muted-foreground/50" />
                </div>
            )}

            <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                        <p className="text-base font-semibold leading-snug">{item.name}</p>
                        {item.description && (
                            <p className="text-sm text-muted-foreground mt-0.5 line-clamp-2">
                                {item.description}
                            </p>
                        )}
                        {item.allergies && item.allergies.length > 0 && (
                            <p className="text-xs font-medium text-amber-600 mt-0.5 flex items-center gap-1">
                                <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
                                <span className="line-clamp-1">
                                    {t('menu_tab.contains_allergens')}: {item.allergies.map((a) => a.name).join(', ')}
                                </span>
                            </p>
                        )}
                        {item.isBundle && item.bundleComponentDetails && item.bundleComponentDetails.length > 0 && (
                            <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
                                {t('menu_tab.includes_label')}: {item.bundleComponentDetails.map((c) => `${c.name} ×${c.quantity}`).join(', ')}
                            </p>
                        )}
                    </div>
                    {isUnavailable && (
                        <Badge variant="secondary" className="text-xs shrink-0">{t('menu_tab.unavailable')}</Badge>
                    )}
                </div>

                <div className="flex items-center justify-between mt-2">
                    <span className="text-base font-semibold">
                        {formatCurrency(item.price, currency)}
                    </span>
                    {canOrder && !isUnavailable && (
                        <Button
                            size="icon"
                            className="h-11 w-11 rounded-full shrink-0 shadow-md shadow-primary/25"
                            onClick={onAdd}
                            aria-label={t('menu_tab.add_item_aria_label', { name: item.name })}
                        >
                            <Plus className="w-4 h-4" />
                        </Button>
                    )}
                </div>
            </div>
        </div>
    );
}
