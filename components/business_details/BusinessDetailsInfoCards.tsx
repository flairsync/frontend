import React from 'react';
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Star, Clock, MapPin, Navigation } from "lucide-react";
import { useTranslation } from 'react-i18next';
import { DiscoveryBusinessProfile } from "@/models/discovery/DiscoveryBusinessProfile";
import { capitalizeCity } from "@/utils/cityLabel";

interface BusinessDetailsInfoCardsProps {
    profile: DiscoveryBusinessProfile;
}

const InfoCard = ({ icon: Icon, title, content, subContent, action, contentClassName }: any) => (
    <Card className="group relative overflow-hidden bg-card border-border/50 rounded-3xl hover:shadow-2xl hover:shadow-primary/5 transition-all duration-500 hover:-translate-y-1">
        <CardContent className="p-6">
            <div className="flex items-start gap-4">
                <div className="p-3 bg-primary/10 rounded-2xl text-primary group-hover:scale-110 transition-transform">
                    <Icon size={24} />
                </div>
                <div className="space-y-1 flex-1">
                    <p className="text-sm font-bold text-muted-foreground uppercase tracking-wider">{title}</p>
                    <div className="flex items-center gap-2">
                        <span className={`text-xl font-bold text-foreground ${contentClassName}`}>{content}</span>
                    </div>
                    {/* KAN-121: the /80 opacity measured 3.81:1 against this card's background;
                        full-opacity text-muted-foreground clears 4.5:1. */}
                    {subContent && <p className="text-sm text-muted-foreground">{subContent}</p>}
                    {action && <div className="pt-2">{action}</div>}
                </div>
            </div>
        </CardContent>
    </Card>
);

// P1-17 (QA round 4, 2026-11-19): always rendered 12h AM/PM, even for fr/es/ca, where this
// page's own opening-hours list (BusinessDetailsTiming.tsx) already shows 24h time. Use the
// 24-hour clock for every non-English locale, matching it.
const formatTimeString = (timeStr: string, language: string) => {
    if (!timeStr) return "";
    const [h, m] = timeStr.split(':');
    if (!language.startsWith('en')) return `${h}:${m}`;
    const hour = parseInt(h);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour % 12 || 12;
    return `${displayHour}:${m} ${ampm}`;
};

const BusinessDetailsInfoCards = ({ profile }: BusinessDetailsInfoCardsProps) => {
    const { t, i18n } = useTranslation("feed");

    return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <InfoCard
                icon={Star}
                title={t("business_page.info_cards.rating_title")}
                content={profile.rating !== null ? `${profile.rating} / 5` : t("business_page.info_cards.no_reviews_yet", "No reviews yet")}
                subContent={profile.reviewCount > 0 ? t("business_page.info_cards.reviews_count", { count: profile.reviewCount }) : t("business_page.info_cards.be_first_review", "Be the first to leave a review")}
            />

            <InfoCard
                icon={Clock}
                title={t("business_page.info_cards.status_title")}
                content={profile.isOpen ? t("business_page.info_cards.status_open_now") : t("business_page.info_cards.status_closed")}
                contentClassName={profile.isOpen ? "text-emerald-700 dark:text-emerald-400" : "text-rose-700 dark:text-rose-400"}
                subContent={profile.changeType === 'closes'
                    ? t("business_page.info_cards.status_closes_at", { time: formatTimeString(profile.changesAt!, i18n.language) })
                    : profile.changeType === 'opens'
                        ? t("business_page.info_cards.status_opens_at", { time: formatTimeString(profile.changesAt!, i18n.language) })
                        : t("business_page.info_cards.status_check_hours")}
            />

            <InfoCard
                icon={MapPin}
                title={t("business_page.info_cards.location_title")}
                content={(profile.city && capitalizeCity(profile.city)) || profile.country?.name || t("business_page.info_cards.location_fallback", "Location")}
                subContent={profile.address}
                action={
                    <Button
                        size="sm"
                        variant="ghost"
                        className="h-8 rounded-lg bg-primary/5 hover:bg-primary/10 text-primary font-bold transition-all px-3"
                        onClick={() => {
                            if (profile.location?.coordinates) {
                                window.open(`https://www.google.com/maps/search/?api=1&query=${profile.location.coordinates[1]},${profile.location.coordinates[0]}`, '_blank');
                            }
                        }}
                    >
                        <Navigation size={14} className="mr-2" />
                        {t("business_page.info_cards.view_on_map_button")}
                    </Button>
                }
            />
        </div>
    );
};

export default BusinessDetailsInfoCards;
