import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/dialog";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Check, Loader2 } from "lucide-react";
import { Subscription } from "@/models/Subscription";
import { SubscriptionPack, getMonthlyEquivalentPrice, isSamePlanFamily } from "@/models/SubscriptionPack";
import { useSubscriptions } from "@/features/subscriptions/useSubscriptions";
import { formatCurrency } from "@/lib/formatCurrency";
import { cn } from "@/lib/utils";

interface ChangePlanModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    subscription: Subscription | null;
}

export function ChangePlanModal({ open, onOpenChange, subscription }: ChangePlanModalProps) {
    const { t, i18n } = useTranslation("management");
    const { subscriptionPacks, fetchingPacks, changePlan, changingPlan } = useSubscriptions();
    const [confirmPack, setConfirmPack] = useState<SubscriptionPack | null>(null);

    const handleConfirmChange = async () => {
        if (!subscription || !confirmPack) return;
        try {
            await changePlan({ subId: subscription.id, packId: confirmPack.id });
            setConfirmPack(null);
            onOpenChange(false);
        } catch {
            // errors handled in mutation onError
        }
    };

    const getButtonLabel = (pack: SubscriptionPack) => {
        const currentPack = subscription?.pack ?? null;
        if (currentPack == null) return t("change_plan_modal.select");
        if (isSamePlanFamily(currentPack, pack)) return t("change_plan_modal.current_plan");

        const currentMonthlyPrice = getMonthlyEquivalentPrice(currentPack);
        const packMonthlyPrice = getMonthlyEquivalentPrice(pack);
        if (packMonthlyPrice > currentMonthlyPrice) return t("change_plan_modal.upgrade");
        if (packMonthlyPrice < currentMonthlyPrice) return t("change_plan_modal.downgrade");
        return t("change_plan_modal.select");
    };

    const availablePacks = subscriptionPacks?.filter((p) => !p.isDefault) ?? [];

    return (
        <>
            <Dialog open={open} onOpenChange={onOpenChange}>
                <DialogContent className="sm:max-w-3xl w-full max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>{t("change_plan_modal.title")}</DialogTitle>
                        <DialogDescription>
                            {t("change_plan_modal.description")}
                        </DialogDescription>
                    </DialogHeader>

                    {fetchingPacks ? (
                        <div className="flex justify-center items-center py-12">
                            <Loader2 className="h-8 w-8 animate-spin text-primary" />
                        </div>
                    ) : availablePacks.length === 0 ? (
                        <p className="text-muted-foreground text-sm py-6 text-center">{t("change_plan_modal.no_plans")}</p>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 py-4">
                            {availablePacks.map((pack) => {
                                const isCurrent = subscription?.pack != null &&
                                    (subscription.pack.id === pack.id || isSamePlanFamily(subscription.pack, pack));
                                const label = getButtonLabel(pack);
                                const isUpgrade = label === t("change_plan_modal.upgrade");
                                return (
                                    <div
                                        key={pack.id}
                                        className={cn(
                                            "relative flex flex-col p-6 rounded-xl border transition-all",
                                            isCurrent
                                                ? "border-primary bg-primary/5"
                                                : "border-border bg-card hover:border-primary/50 hover:shadow-md"
                                        )}
                                    >
                                        {isCurrent && (
                                            <Badge className="absolute top-3 right-3 text-xs">
                                                {t("change_plan_modal.current_plan")}
                                            </Badge>
                                        )}
                                        <h3 className="font-bold text-lg mb-1 pr-24">{pack.name}</h3>
                                        <p className="text-sm text-muted-foreground mb-4 min-h-[2.5rem]">
                                            {pack.getShortDescription()}
                                        </p>
                                        {/* Decision (2026-11-19): follow the Plans page's pricing story
                                            (DB-driven included/extra businesses) — this used to claim a
                                            flat "/business/{period}" rate that doesn't match a pack with
                                            includedBusinesses > 1, plus a raw toFixed(2) price. */}
                                        <div className="flex items-baseline gap-1 mb-1">
                                            <span className="text-2xl font-black">{formatCurrency(pack.price, pack.currency, i18n.language)}</span>
                                            <span className="text-muted-foreground text-sm">
                                                /{pack.pricingType === "monthly" ? "mo" : pack.pricingType === "yearly" ? "yr" : "qtr"}
                                            </span>
                                        </div>
                                        {/* KAN-84: a separate "included" line here, next to the
                                            "businesses_count" feature-list bullet below, read as
                                            contradictory (unrelated pricing facts shown with nothing
                                            connecting them) — one combined line when there's a gap to
                                            explain; nothing extra when the bullet alone covers it.
                                            The wrapper keeps the mb-4 spacing either way, so cards
                                            without a note don't lose the gap above the feature list. */}
                                        <div className="text-xs text-muted-foreground mb-4">
                                            {pack.getBusinessesScalingNote(t, i18n.language)}
                                        </div>
                                        <ul className="text-sm space-y-1.5 mb-6 flex-1 text-muted-foreground">
                                            <li className="flex items-center gap-2">
                                                <Check className="h-4 w-4 text-primary shrink-0" />
                                                {t("change_plan_modal.businesses_count", { count: pack.maxBusinesses })}
                                            </li>
                                            <li className="flex items-center gap-2">
                                                <Check className="h-4 w-4 text-primary shrink-0" />
                                                {t("subscriptions.limits.employees", { count: pack.maxEmployees })}
                                            </li>
                                            <li className="flex items-center gap-2">
                                                <Check className="h-4 w-4 text-primary shrink-0" />
                                                {t("subscriptions.limits.menus", { count: pack.maxMenus })}
                                            </li>
                                            <li className="flex items-center gap-2">
                                                <Check className="h-4 w-4 text-primary shrink-0" />
                                                {t("subscriptions.limits.products", { count: pack.maxProducts })}
                                            </li>
                                        </ul>
                                        <Button
                                            variant={isCurrent ? "outline" : isUpgrade ? "default" : "secondary"}
                                            disabled={isCurrent || changingPlan}
                                            onClick={() => !isCurrent && setConfirmPack(pack)}
                                        >
                                            {isCurrent ? t("change_plan_modal.current_plan") : label}
                                        </Button>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </DialogContent>
            </Dialog>

            <AlertDialog open={!!confirmPack} onOpenChange={(open) => !open && setConfirmPack(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>{t("change_plan_modal.switch_to", { name: confirmPack?.name })}</AlertDialogTitle>
                        <AlertDialogDescription>
                            {t("change_plan_modal.description")}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={changingPlan}>{t("change_plan_modal.cancel")}</AlertDialogCancel>
                        <AlertDialogAction onClick={handleConfirmChange} disabled={changingPlan}>
                            {changingPlan ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                            {t("change_plan_modal.confirm_switch")}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}
