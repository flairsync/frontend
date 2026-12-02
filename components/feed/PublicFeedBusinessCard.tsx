import React, { memo } from "react"
import { motion } from "framer-motion"
import { Star, Clock, MapPin, ExternalLink, Heart, ImageOff } from "lucide-react"
import { BusinessCardDetails } from "@/models/BusinessCardDetails"
import { useFavorites } from "@/features/favorites/useFavorites"
import { usePageContext } from "vike-react/usePageContext"
import { useTranslation } from "react-i18next"
import { cn } from "@/lib/utils"

type Props = {
    businessDetails: BusinessCardDetails
}

const GetStars = memo(({ rating, reviewCount }: { rating: number | null; reviewCount: number }) => {
    const { t } = useTranslation("feed")
    if (rating === null) {
        return (
            <span className="text-[10px] font-bold text-muted-foreground bg-muted px-2 py-0.5 rounded-md">
                {t("feed_card.no_reviews_yet")}
            </span>
        );
    }
    return (
        <div className="flex items-center gap-0.5">
            {[...Array(5)].map((_, i) => (
                <Star
                    key={i}
                    size={14}
                    className={`${i < Math.floor(rating)
                        ? "fill-yellow-400 text-yellow-400"
                        : i < rating
                            ? "fill-yellow-400/50 text-yellow-400/50"
                            : "text-muted-foreground/30"
                        }`}
                />
            ))}
            <span className="ml-1.5 text-xs font-bold text-foreground/80">{rating}</span>
        </div>
    );
})

GetStars.displayName = "GetStars"

const PublicFeedBusinessCard = memo(({ businessDetails }: Props) => {
    const { user } = usePageContext();
    const { addFavorite, removeFavorite } = useFavorites();
    const { t } = useTranslation("feed");

    const toggleFavorite = async (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (businessDetails.isFavorite) {
            await removeFavorite(businessDetails.link);
        } else {
            await addFavorite(businessDetails.link);
        }
    };

    return (
        <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            whileHover={{ y: -6 }}
            transition={{
                duration: 0.2,
                ease: [0.23, 1, 0.32, 1] // Custom snappy ease
            }}
            style={{
                willChange: "transform, opacity",
                backfaceVisibility: "hidden"
            }}
            className="group relative flex flex-col h-full bg-card border border-border/50 rounded-[2rem] overflow-hidden shadow-sm hover:shadow-2xl hover:shadow-primary/5 transition-shadow duration-300"
        >
            <a href={`business/${businessDetails.link}`} className="flex flex-col h-full">
                {/* Image Container */}
                <div className="relative aspect-[4/3] overflow-hidden bg-muted">
                    {businessDetails.image ? (
                        <img
                            src={businessDetails.image}
                            alt={businessDetails.name}
                            loading="lazy"
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                    ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center gap-2">
                            <ImageOff size={36} className="text-muted-foreground/30" />
                            {/* KAN-121: /40 opacity measured 1.76:1; full-opacity text-muted-foreground clears 4.5:1. */}
                            <p className="text-xs text-muted-foreground font-medium">{t("feed_card.no_photo_yet")}</p>
                        </div>
                    )}

                    {/* Overlays */}
                    {businessDetails.image && (
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-60 group-hover:opacity-40 transition-opacity duration-300" />
                    )}

                    {/* P1-28 (QA, 2026-11-18): this card used to show a raw open/closed
                        Badge here AND the Open Now/Closed indicator below — same information
                        twice. The one below is clearer (color + icon), so this one is gone. */}

                    {/* Favorite Button — logged-in users only */}
                    {user && (
                        <div className="absolute top-4 right-4">
                            <button
                                onClick={toggleFavorite}
                                aria-pressed={businessDetails.isFavorite}
                                aria-label={
                                    businessDetails.isFavorite
                                        ? t("feed_card.remove_favorite_aria_label", { name: businessDetails.name, defaultValue: "Remove {{name}} from favourites" })
                                        : t("feed_card.add_favorite_aria_label", { name: businessDetails.name, defaultValue: "Save {{name}} to favourites" })
                                }
                                className={cn(
                                    "flex h-9 w-9 items-center justify-center rounded-full border transition-all duration-300",
                                    businessDetails.isFavorite
                                        ? "bg-primary border-primary text-white shadow-lg shadow-primary/20"
                                        : businessDetails.image
                                            ? "backdrop-blur-md bg-white/10 border-white/20 text-white hover:bg-white/20"
                                            : "bg-background border-border text-muted-foreground hover:bg-muted"
                                )}
                            >
                                <Heart
                                    size={18}
                                    aria-hidden="true"
                                    className={cn(
                                        "transition-transform duration-300",
                                        businessDetails.isFavorite && "fill-current scale-110"
                                    )}
                                />
                            </button>
                        </div>
                    )}

                    {/* Quick Action Button */}
                    <div className="absolute bottom-4 right-4 translate-y-2 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300">
                        <div className="p-2.5 rounded-full bg-primary text-primary-foreground shadow-xl">
                            <ExternalLink size={16} />
                        </div>
                    </div>
                </div>

                {/* Content */}
                <div className="p-6 flex flex-col flex-grow space-y-4">
                    <div className="space-y-1">
                        <h3 className="text-xl font-bold tracking-tight group-hover:text-primary transition-colors line-clamp-1">
                            {businessDetails.name}
                        </h3>
                        <div className="flex items-center gap-2 text-muted-foreground whitespace-nowrap overflow-hidden">
                            <MapPin size={12} className="shrink-0" />
                            <span className="text-xs font-medium truncate">{businessDetails.address}</span>
                        </div>
                    </div>

                    <div className="flex items-center justify-between">
                        <GetStars rating={businessDetails.rating} reviewCount={businessDetails.reviewCount} />
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                            <Clock size={12} className={businessDetails.status === "open" ? "text-green-500/60" : "text-red-500/60"} />
                            <span className="text-[10px] font-bold uppercase tracking-tight">
                                {businessDetails.status === "open" ? t("feed_card.open_now") : t("feed_card.closed")}
                            </span>
                        </div>
                    </div>

                    <div className="pt-2 mt-auto border-t border-border/30 flex items-center justify-between">
                        <p className="text-sm font-bold text-foreground/90">
                            {/* KAN-121: /50 opacity measured 2.14:1; full-opacity text-muted-foreground clears 4.5:1. */}
                            {"$".repeat(businessDetails.priceLevel)} <span className="text-muted-foreground font-medium ml-1">{t("feed_card.price_level")}</span>
                        </p>
                        {businessDetails.rating !== null && businessDetails.reviewCount > 0 && (
                            <p className="text-[10px] font-medium text-muted-foreground bg-muted px-2 py-0.5 rounded-md">
                                {businessDetails.reviewCount} {businessDetails.reviewCount === 1 ? "review" : "reviews"}
                            </p>
                        )}
                    </div>
                </div>
            </a>
        </motion.div>
    )
})

PublicFeedBusinessCard.displayName = "PublicFeedBusinessCard"

export default PublicFeedBusinessCard
