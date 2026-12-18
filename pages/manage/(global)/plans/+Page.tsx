import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { CheckCircle2, ArrowLeft, Loader2, BadgeCheck, Minus, Plus, AlertTriangle } from "lucide-react";
import { SubscriptionPack, PricingType, getMonthlyEquivalentPrice, isSamePlanFamily } from "@/models/SubscriptionPack";
import { SubscriptionStatus } from "@/models/Subscription";
import { useSubscriptions } from "@/features/subscriptions/useSubscriptions";
import BusinessManagementHeader from "@/components/management/BusinessManagementHeader";
import LemonPaymentOverlay from "@/components/payments/LemonPaymentOverlay";
import { openPaddleCheckout } from "@/lib/paddle";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/formatCurrency";
import { usePageContext } from "vike-react/usePageContext";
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
import dayjs from "dayjs";

const PlansPage: React.FC = () => {
  const { t, i18n } = useTranslation(["management", "landing"]);
  const { urlParsed } = usePageContext();
  const { subscriptionPacks, currentUserSubscription, createCheckout, creatingCheckout, changePlan, changingPlan } = useSubscriptions();


  const [billingType, setBillingType] = useState<PricingType>(PricingType.MONTHLY);
  const [businessCount, setBusinessCount] = useState(1);
  const [displayedPacks, setDisplayedPacks] = useState<SubscriptionPack[]>([]);
  const [checkoutLink, setCheckoutLink] = useState<string>();
  const [confirmPack, setConfirmPack] = useState<SubscriptionPack | null>(null);
  const autoCheckoutHandled = useRef(false);

  useEffect(() => {
    if (subscriptionPacks) {
      setDisplayedPacks(subscriptionPacks.filter((pack) => pack.pricingType === billingType));
    }
  }, [subscriptionPacks, billingType]);

  const getPlanAction = (pack: SubscriptionPack): "current" | "upgrade" | "downgrade" | "select" => {
    const currentPack = currentUserSubscription?.pack;
    if (!currentPack) return "select";
    // Same tier, whether it's the exact billing interval or the same plan on a different cycle (e.g. Starter Monthly vs Starter Yearly).
    if (currentPack.id === pack.id || isSamePlanFamily(currentPack, pack)) return "current";

    const currentMonthlyPrice = getMonthlyEquivalentPrice(currentPack);
    const packMonthlyPrice = getMonthlyEquivalentPrice(pack);
    if (packMonthlyPrice > currentMonthlyPrice) return "upgrade";
    if (packMonthlyPrice < currentMonthlyPrice) return "downgrade";
    return "select";
  };

  const planActionLabel: Record<ReturnType<typeof getPlanAction>, string> = {
    current: t("plans_page.current_plan"),
    upgrade: t("plans_page.upgrade"),
    downgrade: t("plans_page.downgrade"),
    select: t("plans_page.select_plan"),
  };

  const onChoosePlan = (packId: string) => {
    const pack = subscriptionPacks?.find((p) => p.id === packId);
    if (pack?.exceedsMaxBusinesses(businessCount)) return;

    const hasRealSubscription = currentUserSubscription?.id && !currentUserSubscription.isDefault;

    // Existing subscribers must go through the change-plan flow (in-place PATCH on Lemon
    // Squeezy) rather than a brand-new checkout, which would start a fresh free trial and
    // create a second subscription on Lemon Squeezy's side. Since this swaps billing
    // immediately with no Lemon Squeezy checkout page to confirm on, ask first.
    if (hasRealSubscription && pack && getPlanAction(pack) !== "select") {
      setConfirmPack(pack);
      return;
    }

    createCheckout({ packId, businessCount }, {
      onSuccess: (checkout) => {
        // Paddle: open its overlay for the transaction our backend created.
        // Lemon Squeezy: hand the hosted URL to the old overlay. Only one of
        // the two comes back, depending on BILLING_PROVIDER.
        if (checkout?.transactionId) {
          void openPaddleCheckout(checkout.transactionId, {
            onCompleted: () => toast(t("plans_page.payment_success")),
          });
          return;
        }
        if (checkout?.url) setCheckoutLink(checkout.url);
      }
    });
  }

  const isOnTrial = currentUserSubscription?.status === SubscriptionStatus.TRIALING
    || currentUserSubscription?.status === SubscriptionStatus.ON_TRIAL;
  const trialEndsAt = currentUserSubscription?.trialEndsAt;

  const handleConfirmChangePlan = () => {
    if (!currentUserSubscription?.id || !confirmPack) return;
    changePlan({ subId: currentUserSubscription.id, packId: confirmPack.id, businessCount }, {
      onSettled: () => setConfirmPack(null),
    });
  }

  // Auto-trigger checkout when arriving from the landing page / login with a packId in the URL.
  useEffect(() => {
    const packId = urlParsed.search.packId;
    if (!packId || autoCheckoutHandled.current || !subscriptionPacks) return;

    const pack = subscriptionPacks.find((p) => p.id === packId);
    if (pack) {
      autoCheckoutHandled.current = true;
      setBillingType(pack.pricingType);

      const newUrl = window.location.pathname + window.location.search
        .replace(new RegExp(`[?&]packId=${packId}`), '')
        .replace(/^&/, '?');
      window.history.replaceState({}, '', newUrl);

      onChoosePlan(packId);
    }
  }, [urlParsed.search.packId, subscriptionPacks]);

  return (
    <div className="p-6 w-full max-w-6xl mx-auto">
      <LemonPaymentOverlay
        url={checkoutLink}
        onOverlayClosed={() => {
          setCheckoutLink(undefined);
        }}

        onCheckoutSuccess={() => {
          setCheckoutLink(undefined);
          toast(t("plans_page.payment_success"));
        }}
      />

      <AlertDialog open={!!confirmPack} onOpenChange={(open) => !open && setConfirmPack(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmPack && getPlanAction(confirmPack) === "downgrade" ? t("plans_page.downgrade") : t("plans_page.upgrade")} {t("plans_page.to_plan", { name: confirmPack?.name })}
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <span>
                {isOnTrial ? (
                  <>
                    {t("plans_page.confirm_trial_prefix")} <strong>{confirmPack?.name}</strong> {t("plans_page.confirm_trial_immediately")}
                    {trialEndsAt ? ` (${t("plans_page.confirm_trial_ends", { date: dayjs(trialEndsAt).format("DD/MM/YYYY") })})` : ""}.
                    {" "}{t("plans_page.confirm_trial_after")}{" "}
                    <strong>{confirmPack?.getFormattedPrice(i18n.language)} {confirmPack?.getPlanDuration(t)}</strong>.
                  </>
                ) : (
                  <>
                    {t("plans_page.confirm_prefix")} <strong>{confirmPack?.name}</strong> {t("plans_page.confirm_immediately")}{" "}
                    <strong>{confirmPack?.getFormattedPrice(i18n.language)} {confirmPack?.getPlanDuration(t)}</strong>.
                  </>
                )}
              </span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={changingPlan}>{t("plans_page.cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmChangePlan} disabled={changingPlan}>
              {changingPlan ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              {t("plans_page.confirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <div className="text-center mb-12">
        {/* Go Back Button */}


        <h1 className="text-4xl font-bold mb-3">{t("plans_page.choose_your_plan")}</h1>
        <p className="text-muted-foreground">
          {t("plans_page.subtitle")}
        </p>

        {/* Billing toggle */}
        <div className="mt-6 inline-flex bg-card rounded-full p-1 shadow-md">
          <Button
            variant={billingType === PricingType.MONTHLY ? "default" : "ghost"}
            className="rounded-full px-5 py-2"
            onClick={() => setBillingType(PricingType.MONTHLY)}
          >
            {t("plans_page.monthly")}
          </Button>
          <Button
            variant={billingType === PricingType.QUARTERLY ? "default" : "ghost"}
            className="rounded-full px-5 py-2"
            onClick={() => setBillingType(PricingType.QUARTERLY)}
          >
            {t("plans_page.quarterly")}
          </Button>
          <Button
            variant={billingType === PricingType.YEARLY ? "default" : "ghost"}
            className="rounded-full px-5 py-2"
            onClick={() => setBillingType(PricingType.YEARLY)}
          >
            {t("plans_page.yearly")}
          </Button>
        </div>

        {/* Business count selector — shared across every plan card below */}
        <div className="mt-6 flex flex-col items-center gap-2">
          <span className="text-sm text-muted-foreground">{t("plans_page.how_many_businesses")}</span>
          <div className="inline-flex items-center gap-3 bg-card rounded-full px-2 py-1 shadow-md">
            <Button
              variant="ghost"
              size="icon"
              className="h-10 w-10 bg-muted rounded-full"
              onClick={() => setBusinessCount((c) => Math.max(1, c - 1))}
              disabled={businessCount <= 1}
              aria-label={t("plans_page.decrease_businesses")}
            >
              <Minus className="h-4 w-4" />
            </Button>
            <span className="w-8 text-center font-bold text-lg">{businessCount}</span>
            <Button
              variant="ghost"
              size="icon"
              className="h-10 w-10 bg-muted rounded-full"
              onClick={() => setBusinessCount((c) => c + 1)}
              aria-label={t("plans_page.increase_businesses")}
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
      {(creatingCheckout || changingPlan) && (
        <div className="flex flex-col items-center justify-center py-6">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground mb-2" />
          <p className="text-sm text-muted-foreground">{t("plans_page.loading")}</p>
        </div>
      )}
      {/* Plans grid */}
      <div className="grid gap-8 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 max-w-6xl mx-auto">
        {displayedPacks.map((pack) => {
          const planAction = getPlanAction(pack);
          const isCurrentPlan = planAction === "current";
          const exceedsMax = pack.exceedsMaxBusinesses(businessCount);

          return (
          <motion.div
            key={pack.id}
            whileHover={{ scale: 1.02 }}
            transition={{ duration: 0.2 }}
          >
            <Card className={cn(
              "relative border border-border shadow-sm hover:shadow-lg transition bg-card flex flex-col h-full",
              isCurrentPlan && "ring-2 ring-emerald-500 border-emerald-500",
              exceedsMax && !isCurrentPlan && "opacity-60"
            )}>
              {isCurrentPlan && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 rounded-full bg-emerald-500 px-3 py-1 text-xs font-semibold text-white shadow-md z-10">
                  <BadgeCheck className="w-3.5 h-3.5" />
                  {t("plans_page.your_current_plan")}
                </div>
              )}
              <CardHeader>
                <CardTitle className="text-2xl font-semibold text-primary mb-1">
                  {pack.name}
                </CardTitle>
                {/* P1-25 (QA round 4, 2026-11-19): same plan descriptions are already
                    translated on the landing page (landing_page.pricing.plan_descriptions) —
                    reuse that instead of the raw, untranslated API description. */}
                <p className="text-sm text-muted-foreground">
                  {t(`landing:landing_page.pricing.plan_descriptions.${pack.name?.toLowerCase()}`, pack.getShortDescription())}
                </p>
              </CardHeader>

              <CardContent className="flex flex-col justify-between flex-grow">
                <div className="mt-2 text-center mb-6">
                  {/* P1-29 (QA round 4, 2026-11-19): plain toFixed(2) + currency code always
                      read like "39.99 EUR" — use the locale-aware formatter so fr/es/ca show
                      "39,99 €" instead. */}
                  <p className="text-4xl font-bold mb-1">
                    {formatCurrency(pack.getTotalPrice(businessCount), pack.currency, i18n.language)}
                  </p>
                  <p className="text-muted-foreground text-sm">{pack.getPlanDuration(t)}</p>
                  {exceedsMax ? (
                    <p className="text-xs text-destructive mt-1 font-medium flex items-center justify-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      {t("plans_page.exceeds_max_businesses", { count: pack.maxBusinesses })}
                    </p>
                  ) : businessCount < pack.minBusinesses && (
                    <p className="text-xs text-primary mt-1 font-medium">
                      {t("plans_page.minimum_businesses", { count: pack.minBusinesses })}
                    </p>
                  )}
                  {/* P1-23 (QA round 4, 2026-11-19): rendered unconditionally, even for the €0
                      Free plan, where "confirmed at checkout" makes no sense — nothing is
                      charged. */}
                  {pack.getTotalPrice(businessCount) > 0 && (
                    <p className="text-[11px] text-muted-foreground mt-1">{t("plans_page.estimated_at_checkout")}</p>
                  )}
                </div>

                <div className="mb-6 grid grid-cols-2 gap-4 text-xs bg-muted/50 p-3 rounded-lg border border-border">
                  <div className="flex flex-col">
                    <span className="text-muted-foreground mb-1">{t("plans_page.businesses")}</span>
                    <span className="font-semibold text-foreground">{pack.maxBusinesses === -1 ? t("plans_page.unlimited") : pack.maxBusinesses}</span>
                    {/* KAN-84: used to render as a disconnected paragraph up near the price,
                        where it read as contradicting this exact number instead of explaining
                        it. Nesting it right under the number it's about makes the relationship
                        obvious. */}
                    {pack.getBusinessesScalingNote(t, i18n.language) && (
                      <span className="text-[10px] text-muted-foreground font-normal mt-0.5 leading-tight">
                        {pack.getBusinessesScalingNote(t, i18n.language)}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-col">
                    <span className="text-muted-foreground mb-1">{t("plans_page.staff")}</span>
                    <span className="font-semibold text-foreground">{pack.maxEmployees === -1 ? t("plans_page.unlimited") : pack.maxEmployees}</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-muted-foreground mb-1">{t("plans_page.menus")}</span>
                    <span className="font-semibold text-foreground">{pack.maxMenus === -1 ? t("plans_page.unlimited") : pack.maxMenus}</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-muted-foreground mb-1">{t("plans_page.products")}</span>
                    <span className="font-semibold text-foreground">{pack.maxProducts === -1 ? t("plans_page.unlimited") : pack.maxProducts}</span>
                  </div>
                </div>

                <ul className="text-sm text-muted-foreground space-y-2 mb-6">
                  {pack.features.map((f) => (
                    <li key={f} className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-primary" />
                      <span>{t(`subscriptions.features.${f}`, f.replace(/_/g, " "))}</span>
                    </li>
                  ))}
                </ul>

                {/* B18 (QA Test Report, 2026-11-18): checked exceedsMax before isCurrentPlan, so
                    the current (Free) plan's own button read "Not Available" once the business
                    count was raised past its max, even though the card itself correctly showed
                    the "current plan" ring/badge right above. */}
                <Button
                  onClick={() => {
                    onChoosePlan(pack.id)
                  }}
                  disabled={isCurrentPlan || exceedsMax || creatingCheckout || changingPlan}
                  variant={isCurrentPlan ? "outline" : exceedsMax ? "secondary" : planAction === "downgrade" ? "secondary" : "default"}
                  className="w-full mt-auto">{!isCurrentPlan && exceedsMax ? t("plans_page.not_available") : planActionLabel[planAction]}</Button>
              </CardContent>
            </Card>
          </motion.div>
          );
        })}
      </div>
    </div>
  );
};

export default PlansPage;
