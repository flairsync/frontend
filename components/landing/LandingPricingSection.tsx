import { useLayoutEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { BadgeCheck, Check } from 'lucide-react';
import React from 'react';
import { animate, createScope, onScroll, Scope, stagger, text, utils } from 'animejs';
import { useTranslation } from 'react-i18next';
import { useSubscriptions } from '@/features/subscriptions/useSubscriptions';
import { PricingType, MONTHS_BY_PRICING_TYPE, isSamePlanFamily } from '@/models/SubscriptionPack';
import { getBillingDiscountPercent } from '@/models/billingDiscount';
import { usePageContext } from 'vike-react/usePageContext';
import { navigate } from 'vike/client/router';

// Sanctioned exception (see DESIGN_SYSTEM.md): the featured pricing card uses this
// specific gradient/ring hex pair instead of design tokens. Kept as a single constant
// so the two usages (gradient background + ring) can't drift independently.
// KAN-121: the original from-[#8A89F9] stop only hit ~2.98:1 against opaque white, and the
// white/90 + white/80 text on top of it was worse still (~2.7–3.3:1). Darkened to
// indigo-600/700 so opaque white clears 4.5:1 even against the lighter stop.
const FEATURED_GRADIENT_CLASS = "bg-gradient-to-b from-[#4F46E5] to-[#4338CA] ring-[#4F46E5]/50";

const LandingPricingSection = () => {
    // "management" is needed to reuse the in-app Plans page's included/extra-business
    // copy below, so the two pages tell the same pricing story instead of diverging.
    const { t, i18n } = useTranslation(["landing", "management"]);
    const { user } = usePageContext();
    const [billingType, setBillingType] = useState<PricingType>(PricingType.MONTHLY);
    const scope = useRef<Scope>(null);

    const { subscriptionPacks, fetchingPacks, currentUserSubscription, creatingCheckout } = useSubscriptions();

    const displayedPacks = subscriptionPacks?.filter(p => p.pricingType === billingType) || [];
    // The Free pack only exists as a single row with no billing period of its own,
    // so it has to be found independently of `billingType` or it vanishes whenever
    // Quarterly/Yearly is selected.
    const freePack = subscriptionPacks?.find(p => parseFloat(p.price.toString()) === 0);
    const paidPacks = displayedPacks.filter(p => parseFloat(p.price.toString()) > 0).slice(0, 3);

    const periodSuffix = t(`landing_page.pricing.period_suffix.${billingType}`);

    const handleSubscribe = (pack: any) => {
        if (!user) {
            navigate(`/signup?origin=${encodeURIComponent('/manage/plans')}&packId=${pack.id}`);
            return;
        }

        if (currentUserSubscription?.pack?.id === pack.id) return;

        navigate(`/manage/plans?packId=${pack.id}`);
    };

    // Relative to the user's active subscription (price is the only reliable tier signal —
    // there's no dedicated tier/rank field on SubscriptionPack).
    const getPlanAction = (pack: any): 'current' | 'upgrade' | 'downgrade' | 'default' => {
        if (!user || !currentUserSubscription?.pack) return 'default';
        if (currentUserSubscription.pack.id === pack.id) return 'current';

        const currentPrice = parseFloat(currentUserSubscription.pack.price.toString());
        const packPrice = parseFloat(pack.price.toString());
        if (packPrice > currentPrice) return 'upgrade';
        if (packPrice < currentPrice) return 'downgrade';
        return 'default';
    };

    useLayoutEffect(() => {
        scope.current = createScope().add(() => {
            utils.$(["#landing_pricing_cards_container", "#landing_pricing_free_container", "#landing_pricing_selector"]).forEach(($el) => {
                animate($el, {
                    opacity: [0, 1],
                    y: ["10rem", "0rem"],
                    duration: 900,
                    alternate: true,
                    easing: 'inOutQuad',
                    autoplay: onScroll({
                        sync: 'play',
                        enter: 'bottom top',
                        leave: 'center top',
                    }),
                });
            });

            const headerTxt = text.split('#landing_pricing_title', { chars: { wrap: 'clip' } });
            animate(headerTxt.chars, {
                y: [{ to: ['100%', '0%'] }],
                duration: 500,
                ease: 'out(3)',
                delay: stagger(30),
                loop: false,
                autoplay: onScroll({
                    sync: 'play',
                    enter: 'bottom top',
                    leave: 'center top',
                }),
            });
        });

        return () => scope.current?.revert();
    }, []);

    const PricingCard = ({ pack, isHighlighted }: { pack: any, isHighlighted: boolean }) => {
        const isFree = parseFloat(pack.price.toString()) === 0;
        const planAction = getPlanAction(pack);
        const isCurrentPlan = planAction === 'current';

        // KAN pricing-page bug: the billing toggle used to carry a static "(10% off)" /
        // "(17% off)" label that drifted from the packs' real prices (e.g. quarterly Pro
        // is actually priced 25% off its monthly price, not 10%) — and a single number on
        // a shared toggle can't be right for three plans with three different real
        // discounts anyway. This computes each pack's own discount from its own monthly
        // sibling's price, so the number shown always matches the price shown.
        // TODO(product): Starter/Pro/Enterprise quarterly discounts currently come out
        // to ~17%/25%/13% respectively (yearly is a consistent ~17% across tiers) — flag
        // for product to confirm whether the quarterly spread is intentional or the
        // Starter/Enterprise quarterly prices should be reset to a uniform ~10% off.
        const monthlySibling = billingType !== PricingType.MONTHLY
            ? subscriptionPacks?.find(p => p.pricingType === PricingType.MONTHLY && isSamePlanFamily(p, pack))
            : undefined;
        const discountPercent = monthlySibling
            ? getBillingDiscountPercent(
                parseFloat(pack.price.toString()),
                MONTHS_BY_PRICING_TYPE[billingType as PricingType],
                parseFloat(monthlySibling.price.toString()),
            )
            : null;

        return (
            <Card
                className={cn(
                    "relative rounded-xl p-6 shadow-lg transform transition-all duration-300 hover:scale-[1.02] border-none flex flex-col h-full",
                    isHighlighted
                        ? `${FEATURED_GRADIENT_CLASS} text-white ring-4 shadow-2xl z-10`
                        : 'bg-muted',
                    isCurrentPlan && 'ring-4 ring-emerald-500'
                )}
            >
                {isCurrentPlan && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 rounded-full bg-emerald-500 px-3 py-1 text-xs font-semibold text-white shadow-md z-20">
                        <BadgeCheck className="w-3.5 h-3.5" />
                        {t('subscriptions.current_plan_badge', 'Your Current Plan')}
                    </div>
                )}
                <CardHeader className="p-0 mb-6">
                    <CardTitle className={cn("text-2xl font-bold mb-4", !isHighlighted && 'text-foreground')}>
                        {pack.name}
                    </CardTitle>
                    <div className="flex items-baseline gap-1">
                        {/* KAN-122: a price amount isn't document structure — was an h2. */}
                        <p className={cn("text-4xl font-extrabold", isHighlighted ? 'text-white' : 'text-foreground')}>
                            {/* Decision (2026-11-19): follow the in-app Plans page's pricing story
                                (DB-driven included/extra businesses), not a flat "/ business" rate
                                that doesn't match how packs with includedBusinesses > 1 actually
                                bill — this used to claim "{{price}} / business / {{period}}". */}
                            {isFree ? t('landing_page.pricing.free_price') : t('landing_page.pricing.price_per_period', { price: pack.getFormattedPrice(i18n.language), period: periodSuffix })}
                        </p>
                        {!!discountPercent && (
                            <span className={cn(
                                "text-xs font-semibold rounded-full px-2 py-0.5",
                                isHighlighted ? "bg-white/20 text-white" : "bg-primary/10 text-primary"
                            )}>
                                {t('landing_page.pricing.save_badge', { percent: discountPercent })}
                            </span>
                        )}
                    </div>
                    <CardDescription className={cn("text-sm mt-4 min-h-[40px]", isHighlighted ? 'text-white' : 'text-muted-foreground')}>
                        {/* P1-7 (QA, 2026-11-18): pack.description comes straight from the DB
                            (seeded/admin-entered, English-only — Pack has no per-locale column),
                            so it never translated. Looks up a translation by plan name for the
                            known seeded plans, falling back to the raw DB text for any custom
                            plan an admin creates that has no matching key. */}
                        {t(`landing_page.pricing.plan_descriptions.${pack.name?.toLowerCase()}`, pack.description || pack.getShortDescription()) as string}
                    </CardDescription>
                </CardHeader>
                <CardContent className="p-0 flex-1 flex flex-col">
                    <ul className="space-y-3 mb-8 flex-1">
                        <li className="flex items-start text-sm font-medium">
                            <Check className={cn("w-4 h-4 mr-3 mt-0.5 shrink-0", isHighlighted ? 'text-white' : 'text-primary')} />
                            {/* KAN-84: the scaling note (included vs. max, +price per extra) used
                                to render as a separate paragraph up near the price, disconnected
                                from this bullet — read as contradicting it instead of elaborating
                                on it. Nesting it directly under the bullet it's actually about
                                makes the relationship (this is the same number, just explained)
                                visually obvious instead of two disconnected-looking statements. */}
                            <span className="flex flex-col">
                                <span>{t("subscriptions.limits.businesses", { count: pack.maxBusinesses })}</span>
                                {!isFree && pack.getBusinessesScalingNote(t, i18n.language, "management:plans_page.") && (
                                    <span className={cn("text-xs font-normal mt-0.5", isHighlighted ? "text-white/80" : "text-muted-foreground")}>
                                        {pack.getBusinessesScalingNote(t, i18n.language, "management:plans_page.")}
                                    </span>
                                )}
                            </span>
                        </li>
                        <li className="flex items-center text-sm font-medium">
                            <Check className={cn("w-4 h-4 mr-3 shrink-0", isHighlighted ? 'text-white' : 'text-primary')} />
                            {t("subscriptions.limits.employees", { count: pack.maxEmployees })}
                        </li>
                        <li className="flex items-center text-sm font-medium">
                            <Check className={cn("w-4 h-4 mr-3 shrink-0", isHighlighted ? 'text-white' : 'text-primary')} />
                            {t("subscriptions.limits.menus", { count: pack.maxMenus })}
                        </li>
                        <li className="flex items-center text-sm font-medium">
                            <Check className={cn("w-4 h-4 mr-3 shrink-0", isHighlighted ? 'text-white' : 'text-primary')} />
                            {t("subscriptions.limits.products", { count: pack.maxProducts })}
                        </li>
                        {pack.features.filter((f: string) => f !== 'api_access').map((feature: string, i: number) => (
                            <li key={i} className="flex items-center text-sm font-medium">
                                <Check className={cn("w-4 h-4 mr-3 shrink-0", isHighlighted ? 'text-white' : 'text-primary')} />
                                {t(`subscriptions.features.${feature}`, feature)}
                            </li>
                        ))}
                    </ul>
                    <div className="flex justify-center mt-auto pt-4">
                        <Button
                            className={cn("w-full py-6 font-semibold rounded-lg",
                                isHighlighted
                                    ? 'bg-[#98D26C] hover:bg-[#8ac263] text-zinc-900 shadow-md'
                                    : 'bg-background hover:bg-muted text-primary border border-primary'
                            )}
                            disabled={creatingCheckout || isCurrentPlan}
                            onClick={() => handleSubscribe(pack)}
                        >
                            {creatingCheckout ? (
                                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-current"></div>
                            ) : isCurrentPlan ? (
                                t('subscriptions.current_plan', 'Current Plan')
                            ) : planAction === 'upgrade' ? (
                                t('subscriptions.upgrade', 'Upgrade')
                            ) : planAction === 'downgrade' ? (
                                t('subscriptions.downgrade', 'Downgrade')
                            ) : isFree ? (
                                // P1-24 (QA round 4, 2026-11-19): reused the hero's "Start Free
                                // Trial" copy — there's no trial, just a free plan.
                                t('landing_page.pricing.get_started_free_button')
                            ) : (
                                t('landing_page.pricing.choose_plan_button')
                            )}
                        </Button>
                    </div>
                    {!isFree && (
                        <p className={cn("text-xs mt-3 text-center", isHighlighted ? 'text-white' : 'text-muted-foreground')}>
                            {t(`landing_page.pricing.billed_note.${billingType}`)}
                        </p>
                    )}
                </CardContent>
            </Card>
        );
    };

    return (
        <div className="bg-muted/50 font-sans text-foreground flex flex-col items-center justify-center px-4 sm:px-8 py-16 sm:py-20">
            <div className="text-center mb-10">
                {/* KAN-122: was an h1 — the page has one real h1 (LandingHero). */}
                {/* KAN-130: the per-char reveal animation wraps each character in its own
                    `overflow: clip` span (text.split's wrap: 'clip', needed so a character
                    sliding up from below stays hidden mid-animation instead of flashing
                    outside the heading). Tailwind's text-4xl/5xl line-heights are tighter
                    than the font's own ascender/descender box (1.1 / 1 respectively), so
                    that clip box left no room for a descender like "p" or "y" and sheared
                    it off. leading-relaxed gives each char's box enough height to clip
                    around the glyph instead of through it, without touching the animation. */}
                <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold mb-2 leading-relaxed" id='landing_pricing_title'>
                    {t('landing_page.pricing.title')}
                </h2>
            </div>

            {/* Toggle Buttons */}
            <div
                role="radiogroup"
                aria-label={t('landing_page.pricing.title')}
                className="flex bg-muted p-1 rounded-full mb-16 relative gap-3"
                id='landing_pricing_selector'
            >
                <Button
                    type="button"
                    role="radio"
                    aria-checked={billingType === PricingType.MONTHLY}
                    onClick={() => setBillingType(PricingType.MONTHLY)}
                    className={cn(
                        "rounded-full px-6 py-2 transition-all duration-300 hover:cursor-pointer hover:scale-105",
                        billingType === PricingType.MONTHLY ? 'shadow-sm' : 'bg-transparent text-muted-foreground'
                    )}
                >
                    {t('landing_page.pricing.monthly_label')}
                </Button>
                <Button
                    type="button"
                    role="radio"
                    aria-checked={billingType === PricingType.QUARTERLY}
                    onClick={() => setBillingType(PricingType.QUARTERLY)}
                    className={cn(
                        "rounded-full px-6 py-2 transition-all duration-300 relative hover:cursor-pointer hover:scale-105",
                        billingType === PricingType.QUARTERLY ? 'shadow-sm' : 'bg-transparent text-muted-foreground'
                    )}
                >
                    {t('landing_page.pricing.quarterly_label')}
                </Button>
                <Button
                    type="button"
                    role="radio"
                    aria-checked={billingType === PricingType.YEARLY}
                    onClick={() => setBillingType(PricingType.YEARLY)}
                    className={cn(
                        "rounded-full px-6 py-2 transition-all duration-300 relative hover:cursor-pointer hover:scale-105",
                        billingType === PricingType.YEARLY ? 'shadow-sm' : 'bg-transparent text-muted-foreground'
                    )}
                >
                    {t('landing_page.pricing.yearly_label')}
                </Button>
            </div>

            {fetchingPacks && (
                <div className="flex justify-center py-20">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                </div>
            )}

            {!fetchingPacks && (
                <div className="flex flex-col items-center w-full max-w-6xl mx-auto gap-16">
                    {/* Free Option - Top */}
                    {freePack && (
                        <div id='landing_pricing_free_container' className="w-full max-w-md">
                            <PricingCard pack={freePack} isHighlighted={false} />
                        </div>
                    )}

                    {/* Paid Options - Bottom Grid */}
                    {paidPacks.length > 0 && (
                        <div id='landing_pricing_cards_container' className="grid grid-cols-1 md:grid-cols-3 gap-8 w-full">
                            {paidPacks.map((pack, index) => (
                                <PricingCard
                                    key={pack.id}
                                    pack={pack}
                                    isHighlighted={index === 1} // Highlight the middle paid plan
                                />
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default LandingPricingSection;
