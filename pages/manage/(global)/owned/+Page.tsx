import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Building, Settings, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Business } from "@/models/Business";
import { useMyBusinesses } from "@/features/business/useMyBusinesses";
import { useSubscriptions } from "@/features/subscriptions/useSubscriptions";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useUsage } from "@/features/subscriptions/useUsage";
import { useSubscriptionStore } from "@/features/subscriptions/SubscriptionStore";
import { cn } from "@/lib/utils";
import { useTranslation } from "react-i18next";
import { formatDate } from "@/lib/formatDate";

const ownedBusinesses: Business[] = [
];
const OwnedPage = () => {
    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const {
        myBusinesses,
        loadingMyBussinesses: isLoading,
    } = useMyBusinesses(page, limit);
    const { usage } = useUsage();
    const { currentUserSubscription } = useSubscriptions();
    const { openUpgradeModal } = useSubscriptionStore();

    const { t, i18n } = useTranslation();
    const canCreateBusiness = usage?.canCreateBusiness ?? (currentUserSubscription ? true : false);
    const isLimitReached = !canCreateBusiness;

    return (
        <div className="p-6 w-full">
            <div className="flex items-center justify-between mb-6">
                <div>
                    <h1 className="text-2xl font-bold">{t("owned_page.title")}</h1>
                    <p className="text-muted-foreground mt-1">
                        {t("owned_page.subtitle")}
                    </p>
                </div>
                <div className="flex flex-col items-end">
                    <Button
                        className={cn(
                            "rounded-xl px-4 transition h-11",
                            canCreateBusiness
                                ? "bg-primary hover:bg-primary/90 text-primary-foreground"
                                : "bg-muted text-muted-foreground cursor-not-allowed border-border"
                        )}
                        onClick={(e) => {
                            if (canCreateBusiness) {
                                window.location.href = "/manage/owned/new";
                            } else {
                                openUpgradeModal(t("owned_page.limit_reached_message"));
                            }
                        }}
                    >
                        {t("owned_page.create_business")}
                        {!canCreateBusiness && <span className="text-[10px] font-bold text-primary uppercase ml-2">{t("owned_page.upgrade")}</span>}
                    </Button>
                </div>
            </div>

            {
                isLoading && !myBusinesses?.length ? (
                    <div className="flex flex-col items-center justify-center py-20 gap-3 border border-dashed border-border rounded-xl bg-muted/50">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                        <p className="text-sm text-muted-foreground font-medium">{t("owned_page.loading")}</p>
                    </div>
                ) : myBusinesses && myBusinesses.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {myBusinesses.map((biz) => (
                            <Card
                                key={biz.id}
                                className="hover:shadow-lg transition-all border border-border group overflow-hidden"
                            >
                                {/* KAN-115: name + date had no gap and could run together for a long
                                    name; keep the date on its own line, pinned to not wrap/shrink.
                                    KAN-111: toLocaleDateString() with no args gave a different format
                                    than Overview/Billing — now the shared helper.
                                    KAN-115 (round 14): `truncate` cut the name to one line even when
                                    the card had room for two — line-clamp-2 uses that room first and
                                    only ellipsizes once it's genuinely out of space.
                                    KAN-115 (round 15): the name+avatar group had no flex-grow and
                                    CardTitle had no min-w-0/break-words, so a single-word name (no
                                    spaces to wrap at) was squeezed into whatever sliver of width was
                                    left beside the date and then hard-clipped by the Card's own
                                    overflow-hidden (rounded corners) instead of wrapping within its
                                    2 allowed lines — the name now gets the full row width, and
                                    break-words lets a long single word wrap mid-word rather than
                                    overflow. The date moves below the name so it never competes with
                                    it for width in the first place. */}
                                <CardHeader className="flex flex-col gap-1 pb-2">
                                    <div className="flex items-start gap-3 min-w-0">
                                        <Avatar className="h-10 w-10 border border-border shadow-sm shrink-0">
                                            <AvatarImage src={biz.logo} alt={biz.name} />
                                            <AvatarFallback className="bg-blue-50 text-blue-600 font-bold">
                                                {biz.name.charAt(0).toUpperCase()}
                                            </AvatarFallback>
                                        </Avatar>
                                        <CardTitle className="text-lg group-hover:text-primary transition-colors line-clamp-2 min-w-0 flex-1 break-words">
                                            {biz.name}
                                        </CardTitle>
                                    </div>
                                    <span className="text-xs text-muted-foreground font-medium pl-[52px]">
                                        {formatDate(biz.createdAt, i18n.language)}
                                    </span>
                                </CardHeader>

                                <CardContent>
                                    <div className="space-y-3">
                                        <div className="flex flex-col gap-1.5">
                                            <p className="text-sm text-muted-foreground flex items-center gap-2">
                                                <Users className="h-4 w-4 text-muted-foreground" />
                                                <span className="font-medium text-foreground/80">{t("owned_page.owner")}</span>
                                            </p>
                                            <p className="text-sm text-muted-foreground flex items-center gap-2">
                                                <Building className="h-4 w-4 text-muted-foreground" />
                                                <span className="font-medium text-foreground/80">{biz.type ? t(`business_types.${biz.type?.name ?? biz.type}`, { defaultValue: biz.type?.name ?? String(biz.type) }) : t("owned_page.other")}</span>
                                            </p>
                                        </div>

                                        {/* KAN-115: "View Dashboard" was wrapping onto two lines next to
                                            Settings on narrower cards — keep both actions on one line
                                            where there's room. KAN-115 (round 14): at 935px there wasn't
                                            room, and the Card's own overflow-hidden (for its rounded
                                            corners/hover effect) clipped "Settings" to "Setting" instead
                                            of wrapping — flex-wrap lets this row drop to two lines
                                            instead of overflowing the card at all. */}
                                        <div className="pt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border">
                                            <a
                                                href={`/manage/${biz.id}/owner/home`}
                                                className="inline-flex items-center whitespace-nowrap text-primary text-sm font-semibold hover:text-primary/80 transition-colors gap-1 group/link"
                                            >
                                                {t("owned_page.view_dashboard")}
                                                <span className="group-hover/link:translate-x-0.5 transition-transform">→</span>
                                            </a>
                                            <div className="flex gap-2 shrink-0">
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    className="h-8 px-2 text-muted-foreground hover:text-primary hover:bg-primary/10"
                                                    asChild
                                                >
                                                    <a href={`/manage/${biz.id}/owner/settings`}>
                                                        <Settings className="h-4 w-4 mr-1" />
                                                        <span className="text-xs">{t("owned_page.settings")}</span>
                                                    </a>
                                                </Button>
                                            </div>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                ) : (
                    <div className="text-center text-muted-foreground border-2 border-dashed border-border rounded-2xl p-16 bg-muted/30">
                        <div className="bg-card p-4 rounded-full shadow-sm w-fit mx-auto mb-4 border border-border">
                            <Building className="h-8 w-8 text-muted-foreground/50" />
                        </div>
                        <p className="text-xl font-bold text-foreground mb-2">{t("owned_page.empty_title")}</p>
                        <p className="text-muted-foreground mb-8 max-w-sm mx-auto">
                            {t("owned_page.empty_description")}
                        </p>
                        <Button
                            className={cn(
                                "rounded-xl shadow-md px-8 py-6 h-auto font-bold transition",
                                canCreateBusiness
                                    ? "bg-primary hover:bg-primary/90 text-primary-foreground"
                                    : "bg-muted text-muted-foreground cursor-not-allowed border-border"
                            )}
                            onClick={() => {
                                if (canCreateBusiness) {
                                    window.location.href = "/manage/owned/new";
                                } else {
                                    openUpgradeModal(t("owned_page.limit_reached_message"));
                                }
                            }}
                        >
                            {canCreateBusiness ? t("owned_page.create_business_now") : t("owned_page.unlock_more_businesses")}
                        </Button>
                    </div>
                )
            }
        </div >
    );
};

export default OwnedPage;
