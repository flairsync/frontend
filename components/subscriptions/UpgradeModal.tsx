import React, { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useSubscriptions } from "@/features/subscriptions/useSubscriptions";
import { Button } from "@/components/ui/button";
import { Check, Crown, Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSubscriptionStore } from "@/features/subscriptions/SubscriptionStore";
import { PricingType, getMonthlyEquivalentPrice, isSamePlanFamily } from "@/models/SubscriptionPack";
import { cn } from "@/lib/utils";
import { openPaddleCheckout } from "@/lib/paddle";
import { formatCurrency } from "@/lib/formatCurrency";

const UpgradeModal: React.FC = () => {
    const { t, i18n } = useTranslation("management");
    const { isUpgradeModalOpen, closeUpgradeModal, limitMessage } = useSubscriptionStore();
    const { subscriptionPacks, fetchingPacks, currentUserSubscription, createCheckout, creatingCheckout, changePlan, changingPlan } = useSubscriptions();
    const [billingType, setBillingType] = useState<PricingType>(PricingType.MONTHLY);

    const handleSubscribe = (packId: string) => {
        const hasRealSubscription = currentUserSubscription?.id && !currentUserSubscription.isDefault;

        // Existing subscribers must go through change-plan (in-place PATCH on Lemon Squeezy)
        // rather than a brand-new checkout, which would start a fresh free trial and create
        // a second subscription on Lemon Squeezy's side.
        if (hasRealSubscription) {
            changePlan({ subId: currentUserSubscription!.id, packId }).then(() => {
                closeUpgradeModal();
            }).catch(() => { });
            return;
        }

        createCheckout({ packId }, {
            onSuccess: (checkout) => {
                // Paddle: open its overlay for the transaction our backend created.
                // Lemon Squeezy: hand the hosted URL to a full-page redirect. Only one
                // of the two comes back, depending on BILLING_PROVIDER.
                if (checkout?.transactionId) {
                    void openPaddleCheckout(checkout.transactionId);
                    return;
                }
                if (checkout?.url) {
                    window.location.href = checkout.url;
                }
            }
        });
    };

    const displayedPacks = subscriptionPacks?.filter(
        (p) => p.pricingType === billingType
    ) || [];

    // Only show plans that are a genuine tier upgrade, comparing on a normalized
    // per-month basis so a Yearly subscriber isn't compared against Monthly prices raw.
    const currentPack = currentUserSubscription?.pack;
    const upgradePacks = displayedPacks.filter(p => {
        if (currentPack && isSamePlanFamily(currentPack, p)) return false;
        const packMonthlyPrice = getMonthlyEquivalentPrice(p);
        const currentMonthlyPrice = currentPack ? getMonthlyEquivalentPrice(currentPack) : 0;
        return packMonthlyPrice > currentMonthlyPrice;
    });

    return (
        <Dialog
            open={isUpgradeModalOpen}
            onOpenChange={(open) => {
                if (!open && !creatingCheckout) closeUpgradeModal();
            }}
        >
            <DialogContent className="sm:max-w-4xl w-full max-h-[95vh] overflow-y-auto p-0 rounded-xl border-none bg-muted">
                <div className="p-6 sm:p-10">
                    <DialogHeader className="mb-8">
                        <div className="flex items-center justify-center gap-3 mb-4">
                            <div className="bg-primary/10 p-3 rounded-xl">
                                <Crown className="h-8 w-8 text-primary" />
                            </div>
                        </div>
                        <DialogTitle className="text-3xl font-bold text-center">{t("subscriptions.upgrade_your_plan")}</DialogTitle>
                        <DialogDescription className="text-center text-muted-foreground text-lg mt-2 max-w-md mx-auto">
                            {limitMessage || t("subscriptions.upgrade_message", "Choose a plan that fits your business needs and unlock more power.")}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="flex justify-center mb-10">
                        <div className="flex bg-muted p-1 rounded-full gap-1 shadow-inner border border-border/50">
                            <Button
                                size="sm"
                                variant={billingType === PricingType.MONTHLY ? "default" : "ghost"}
                                className={cn(
                                    "rounded-full px-6 py-2.5 h-auto font-bold transition-all text-sm",
                                    billingType === PricingType.MONTHLY ? "shadow-sm" : "text-muted-foreground hover:bg-background"
                                )}
                                onClick={() => setBillingType(PricingType.MONTHLY)}
                            >
                                Monthly
                            </Button>
                            <Button
                                size="sm"
                                variant={billingType === PricingType.QUARTERLY ? "default" : "ghost"}
                                className={cn(
                                    "rounded-full px-6 py-2.5 h-auto font-bold transition-all text-sm",
                                    billingType === PricingType.QUARTERLY ? "shadow-sm" : "text-muted-foreground hover:bg-background"
                                )}
                                onClick={() => setBillingType(PricingType.QUARTERLY)}
                            >
                                Quarterly
                            </Button>
                            <Button
                                size="sm"
                                variant={billingType === PricingType.YEARLY ? "default" : "ghost"}
                                className={cn(
                                    "rounded-full px-6 py-2.5 h-auto font-bold transition-all text-sm",
                                    billingType === PricingType.YEARLY ? "shadow-sm" : "text-muted-foreground hover:bg-background"
                                )}
                                onClick={() => setBillingType(PricingType.YEARLY)}
                            >
                                Yearly
                            </Button>
                        </div>
                    </div>

                    {fetchingPacks ? (
                        <div className="flex justify-center items-center py-20">
                            <Loader2 className="h-10 w-10 animate-spin text-primary" />
                        </div>
                    ) : (
                        <div className={cn(
                            "grid gap-6",
                            upgradePacks.length === 1 ? "max-w-md mx-auto grid-cols-1" :
                                upgradePacks.length === 2 ? "max-w-2xl mx-auto grid-cols-1 md:grid-cols-2" :
                                    "grid-cols-1 md:grid-cols-3"
                        )}>
                            {upgradePacks.map((pack) => {
                                const isFree = parseFloat(pack.price.toString()) === 0;

                                return (
                                    <div
                                        key={pack.id}
                                        className="relative flex flex-col p-8 rounded-xl border border-border bg-card shadow-sm hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1"
                                    >
                                        <div className="mb-6">
                                            <h3 className="text-2xl font-bold text-foreground">{pack.name}</h3>
                                            <p className="text-sm text-muted-foreground mt-2 leading-relaxed min-h-[3rem]">
                                                {pack.description || pack.getShortDescription()}
                                            </p>
                                        </div>

                                        {/* Decision (2026-11-19): follow the Plans page's pricing story
                                            (DB-driven included/extra businesses), not a flat
                                            "per_business_price" rate — also fixed the raw toFixed(2)
                                            price and the hardcoded "Free" label while here. */}
                                        <div className="mb-8">
                                            <div className="flex items-baseline gap-1">
                                                <span className="text-4xl font-black text-foreground">
                                                    {isFree ? t("billing_page.free") : formatCurrency(pack.price, pack.currency, i18n.language)}
                                                </span>
                                                {!isFree && (
                                                    <span className="text-muted-foreground font-bold text-lg">
                                                        /{billingType === PricingType.MONTHLY ? "mo" : billingType === PricingType.QUARTERLY ? "qtr" : "yr"}
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        <ul className="mb-10 space-y-4 flex-1 text-sm font-medium text-muted-foreground">
                                            <li className="flex items-start">
                                                <Check className="h-5 w-5 text-primary mr-3 shrink-0 mt-0.5" />
                                                {/* KAN-84: the scaling note used to render as a separate
                                                    paragraph up near the price, disconnected from this
                                                    bullet — read as contradicting it instead of
                                                    elaborating on it. */}
                                                <span className="flex flex-col">
                                                    <span>{t("subscriptions.limits.businesses", { count: pack.maxBusinesses })}</span>
                                                    {!isFree && pack.getBusinessesScalingNote(t, i18n.language) && (
                                                        <span className="text-xs font-normal mt-0.5">
                                                            {pack.getBusinessesScalingNote(t, i18n.language)}
                                                        </span>
                                                    )}
                                                </span>
                                            </li>
                                            <li className="flex items-start">
                                                <Check className="h-5 w-5 text-primary mr-3 shrink-0 mt-0.5" />
                                                <span>{t("subscriptions.limits.employees", { count: pack.maxEmployees })}</span>
                                            </li>
                                            <li className="flex items-start">
                                                <Check className="h-5 w-5 text-primary mr-3 shrink-0 mt-0.5" />
                                                <span>{t("subscriptions.limits.menus", { count: pack.maxMenus })}</span>
                                            </li>
                                            <li className="flex items-start">
                                                <Check className="h-5 w-5 text-primary mr-3 shrink-0 mt-0.5" />
                                                <span>{t("subscriptions.limits.products", { count: pack.maxProducts })}</span>
                                            </li>
                                        </ul>

                                        <Button
                                            className="w-full py-7 rounded-xl font-bold text-lg shadow-lg hover:shadow-primary/20 transition-all"
                                            disabled={creatingCheckout || changingPlan}
                                            onClick={() => handleSubscribe(pack.id)}
                                        >
                                            {creatingCheckout || changingPlan ? (
                                                <Loader2 className="h-6 w-6 animate-spin" />
                                            ) : (
                                                "Get Started"
                                            )}
                                        </Button>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
};

export default UpgradeModal;
