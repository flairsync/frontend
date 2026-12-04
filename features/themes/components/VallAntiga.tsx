import type { CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import { motion } from "framer-motion";
import { PhotoProvider, PhotoView } from "react-photo-view";
import "react-photo-view/dist/react-photo-view.css";
import { MapPin, Phone, Mail, Facebook, Instagram, Globe, Star, Landmark, UtensilsCrossed, CalendarClock, Clock, MessageSquareText } from "lucide-react";
import { ThemeComponentProps } from "../registry";
import BusinessDetailsMenu from "@/components/business_details/BusinessDetailsMenu";
import BusinessDetailsTableReservation from "@/components/business_details/BusinessDetailsTableReservation";
import BusinessDetailsInfoCards from "@/components/business_details/BusinessDetailsInfoCards";
import BusinessDetailsReviews from "@/components/business_details/BusinessDetailsReviews";
import { sortOpeningHours, formatOpeningPeriod, getOrderedMedia, getSignatureMenuItems, SECTION_CONTAINER, SignatureMenuItem } from "../utils";
import { formatCurrency } from "@/lib/formatCurrency";
import { useBodyThemeScope } from "../useBodyThemeScope";
import { DepthCarousel } from "../DepthCarousel";
import { useEffect, useRef, useState } from "react";

type Mote = { x: number; y: number; r: number; speed: number; drift: number; angle: number; alpha: number };

// Ambient dust motes drifting slowly upward across the hero, as if catching
// a shaft of sunlight in an old building — this theme's answer to Alpine
// Snow's falling snow, but rising, warm, and far sparser. A single static
// frame (no rAF loop) when the viewer prefers reduced motion.
function DustMotes() {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        const parent = canvas?.parentElement;
        if (!canvas || !parent) return;

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        let width = 0;
        let height = 0;
        let motes: Mote[] = [];
        let frameId = 0;

        const resize = () => {
            width = parent.clientWidth;
            height = parent.clientHeight;
            canvas.width = width * dpr;
            canvas.height = height * dpr;
            canvas.style.width = `${width}px`;
            canvas.style.height = `${height}px`;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

            const count = Math.round((width * height) / 28000);
            motes = Array.from({ length: count }, () => ({
                x: Math.random() * width,
                y: Math.random() * height,
                r: 0.8 + Math.random() * 1.8,
                speed: 0.15 + Math.random() * 0.3,
                drift: Math.random() * 0.4 - 0.2,
                angle: Math.random() * Math.PI * 2,
                alpha: 0.2 + Math.random() * 0.4,
            }));
        };

        const draw = () => {
            ctx.clearRect(0, 0, width, height);
            for (const m of motes) {
                ctx.beginPath();
                ctx.fillStyle = `rgba(214, 178, 122, ${m.alpha})`;
                ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
                ctx.fill();
            }
        };

        const step = () => {
            for (const m of motes) {
                m.angle += 0.006;
                m.y -= m.speed;
                m.x += m.drift + Math.sin(m.angle) * 0.25;
                if (m.y < -4) {
                    m.y = height + 4;
                    m.x = Math.random() * width;
                }
                if (m.x > width + 4) m.x = -4;
                if (m.x < -4) m.x = width + 4;
            }
            draw();
            frameId = requestAnimationFrame(step);
        };

        resize();
        draw();
        window.addEventListener("resize", resize);
        if (!prefersReducedMotion) frameId = requestAnimationFrame(step);

        return () => {
            window.removeEventListener("resize", resize);
            if (frameId) cancelAnimationFrame(frameId);
        };
    }, []);

    return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden />;
}

// The heritage identity's own 3D gesture: a museum-plaque arch that turns
// over — face is the photo, reverse is the dish's own description (or a
// generic "house favourite" line when the owner hasn't written one).
function FlipArch({ dish, currency }: { dish: SignatureMenuItem; currency?: string }) {
    const { t } = useTranslation("feed");
    const [flipped, setFlipped] = useState(false);

    return (
        <div
            className="flex flex-col items-center w-28 md:w-36 [perspective:1000px] cursor-pointer"
            onClick={() => setFlipped((f) => !f)}
            onMouseEnter={() => setFlipped(true)}
            onMouseLeave={() => setFlipped(false)}
        >
            <div className="relative w-28 h-36 md:w-36 md:h-48 [transform-style:preserve-3d]">
                <motion.div
                    animate={{ rotateY: flipped ? 180 : 0 }}
                    transition={{ duration: 0.6, ease: "easeInOut" }}
                    className="absolute inset-0 [transform-style:preserve-3d]"
                >
                    <div className="absolute inset-0 rounded-t-full overflow-hidden border-2 border-[var(--t-accent)] [backface-visibility:hidden]">
                        <img src={dish.imageUrl} alt={dish.name} loading="lazy" className="w-full h-full object-cover" />
                    </div>
                    <div
                        className="absolute inset-0 rounded-t-full overflow-hidden border-2 border-[var(--t-accent)] bg-[var(--t-accent)] text-[var(--t-accent-fg)] flex items-center justify-center p-4 text-center [backface-visibility:hidden]"
                        style={{ transform: "rotateY(180deg)" }}
                    >
                        <p className="text-xs leading-snug">
                            {dish.description || t("business_page.signature_dishes.house_favourite", "A house favourite.")}
                        </p>
                    </div>
                </motion.div>
            </div>
            <p className="mt-3 text-sm font-medium text-center" style={{ fontVariant: "small-caps" }}>{dish.name}</p>
            <p className="text-xs text-[var(--t-muted-fg)]">{formatCurrency(dish.price, currency || "EUR")}</p>
        </div>
    );
}

// Stone + aged copper/gold, small-caps serif, arch-topped image frames
// echoing the Romanesque architecture of Andorra's old towns (e.g. Sant
// Joan de Caselles, Casa de la Vall) — a heritage/old-quarter identity.
// The rounded-t-full "arch" frame is this theme's signature and is reused
// for both the hero image and the gallery grid.
const TOKENS = {
    "--t-bg": "#f5f1e8",
    "--t-fg": "#2b2620",
    "--t-muted": "#e9e1d0",
    "--t-muted-fg": "#7d7461",
    "--t-border": "#d4c9ab",
    "--t-accent": "#9c6b2e",
    "--t-accent-fg": "#f5f1e8",
} as CSSProperties;

// Scopes the shared marketplace components (BusinessDetailsMenu,
// BusinessDetailsTableReservation, BusinessDetailsReviews, ...) to this
// theme's stone/copper identity instead of FlairSync's own fixed
// blue/rounded chrome — see features/themes/useBodyThemeScope.ts.
const SHADCN_VARS: Record<string, string> = {
    "--background": "#f5f1e8",
    "--foreground": "#2b2620",
    "--card": "#f5f1e8",
    "--card-foreground": "#2b2620",
    "--popover": "#f5f1e8",
    "--popover-foreground": "#2b2620",
    "--primary": "#9c6b2e",
    "--primary-foreground": "#f5f1e8",
    "--secondary": "#e9e1d0",
    "--secondary-foreground": "#2b2620",
    "--muted": "#e9e1d0",
    "--muted-foreground": "#7d7461",
    "--accent": "#e9e1d0",
    "--accent-foreground": "#2b2620",
    "--border": "#d4c9ab",
    "--input": "#d4c9ab",
    "--ring": "#9c6b2e",
    "--radius": "0.25rem",
};

const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });

export function VallAntigaTheme({ profile, menu }: ThemeComponentProps) {
    const { t } = useTranslation("feed");
    useBodyThemeScope(SHADCN_VARS);

    const media = getOrderedMedia(profile.media);
    const hours = sortOpeningHours(profile.openingHours);
    const hasMenu = !!menu && menu.categories.length > 0;
    const addressLabel = profile.address || (profile.city ? `${profile.city}, ${profile.country?.name || ""}` : profile.country?.name || "");
    const heroImage = media[0];
    const signatureDishes = getSignatureMenuItems(menu);

    const wayfindingLinks = [
        hasMenu && { id: "menu-section", label: t("business_page.header.order_online_button", "Menu"), icon: UtensilsCrossed },
        profile.allowReservations && { id: "reservation-section", label: t("business_page.header.reserve_table_button", "Reserve"), icon: CalendarClock },
        hours.length > 0 && { id: "hours-section", label: t("business_page.timing.section_title", "Hours"), icon: Clock },
        { id: "reviews-section", label: t("business_page.reviews.section_title", "Reviews"), icon: MessageSquareText },
    ].filter(Boolean) as { id: string; label: string; icon: typeof UtensilsCrossed }[];

    return (
        <main style={{ ...TOKENS, ...SHADCN_VARS }} className="min-h-screen bg-[var(--t-bg)] text-[var(--t-fg)]">
            {/* Wayfinding bar — a heritage-site directory plaque, sticky at the
               top. No other theme has a persistent nav; here it doubles as the
               "distinct structure" this theme is built around. */}
            <nav className="sticky top-0 z-20 bg-[var(--t-bg)]/95 backdrop-blur-sm border-b border-[var(--t-border)]">
                <div className={`${SECTION_CONTAINER} !py-3 flex items-center justify-center gap-6 overflow-x-auto`}>
                    {wayfindingLinks.map(({ id, label, icon: Icon }) => (
                        <button
                            key={id}
                            onClick={() => scrollTo(id)}
                            className="shrink-0 flex items-center gap-1.5 text-xs uppercase tracking-wide text-[var(--t-muted-fg)] hover:text-[var(--t-accent)] transition-colors"
                        >
                            <Icon size={13} /> {label}
                        </button>
                    ))}
                </div>
            </nav>

            {/* Hero — centered, symmetric, arch-topped image frame, with dust
               motes drifting through the whole hero like sunlight in an old
               building */}
            <header className="relative px-6 pt-20 pb-16 text-center overflow-hidden">
                <DustMotes />
                <div className="relative max-w-xl mx-auto flex flex-col items-center">
                    {heroImage ? (
                        <motion.div
                            initial={{ opacity: 0, y: -16 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.7, ease: "easeOut" }}
                            className="relative w-40 h-52 md:w-48 md:h-64 rounded-t-full overflow-hidden border-4 border-[var(--t-accent)] shadow-lg mb-8"
                        >
                            {/* An old photograph coming into color, then a slow
                               idle drift — this theme's signature motion,
                               standing in for a "chef's story" beat */}
                            <motion.img
                                src={heroImage.url}
                                alt=""
                                className="w-full h-full object-cover"
                                initial={{ filter: "sepia(1) contrast(1.05) brightness(0.9)", scale: 1 }}
                                animate={{ filter: "sepia(0) contrast(1) brightness(1)", scale: [1, 1.07, 1] }}
                                transition={{
                                    filter: { duration: 1.8, delay: 0.4, ease: "easeInOut" },
                                    scale: { duration: 14, repeat: Infinity, ease: "easeInOut" },
                                }}
                            />
                            {/* A single glint of light catching the glass, once the
                               photograph has come into color */}
                            <motion.div
                                className="absolute inset-0 pointer-events-none"
                                style={{
                                    background: "linear-gradient(115deg, transparent 42%, rgba(255,255,255,0.55) 50%, transparent 58%)",
                                }}
                                initial={{ x: "-120%" }}
                                animate={{ x: "120%" }}
                                transition={{ duration: 1.4, delay: 2.4, ease: "easeInOut" }}
                            />
                        </motion.div>
                    ) : profile.logo ? (
                        <img src={profile.logo} alt={profile.name} className="w-20 h-20 rounded-full object-cover border-2 border-[var(--t-accent)] mb-6" />
                    ) : (
                        <Landmark size={40} className="text-[var(--t-accent)] mb-6" />
                    )}

                    <h1 className="text-4xl md:text-5xl font-semibold tracking-[0.03em] uppercase" style={{ fontVariant: "small-caps" }}>
                        {profile.name}
                    </h1>
                    <div className="mt-4 flex items-center gap-3">
                        <span className="h-px w-12 bg-[var(--t-accent)]" />
                        <Landmark size={14} className="text-[var(--t-accent)]" />
                        <span className="h-px w-12 bg-[var(--t-accent)]" />
                    </div>
                    {profile.description && (
                        <p className="mt-6 text-[var(--t-muted-fg)] leading-relaxed">{profile.description}</p>
                    )}
                    <div className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-sm text-[var(--t-muted-fg)]">
                        {profile.rating !== null && (
                            <span className="inline-flex items-center gap-1">
                                <Star size={14} className="fill-[var(--t-accent)] text-[var(--t-accent)]" />
                                {profile.rating}
                                {profile.reviewCount > 0 && <span>({profile.reviewCount})</span>}
                            </span>
                        )}
                        {addressLabel && (
                            <span className="inline-flex items-center gap-1">
                                <MapPin size={14} /> {addressLabel}
                            </span>
                        )}
                    </div>

                    {(profile.allowReservations || profile.allowOrders) && (
                        <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
                            {profile.allowReservations && (
                                <button
                                    onClick={() => scrollTo("reservation-section")}
                                    className="px-8 py-3 border-2 border-[var(--t-accent)] bg-[var(--t-accent)] text-[var(--t-accent-fg)] text-sm tracking-wide uppercase hover:opacity-90 transition-opacity"
                                >
                                    {t("business_page.header.reserve_table_button", "Reserve a Table")}
                                </button>
                            )}
                            {profile.allowOrders && hasMenu && (
                                <button
                                    onClick={() => scrollTo("menu-section")}
                                    className="px-8 py-3 border-2 border-[var(--t-accent)] text-[var(--t-accent)] text-sm tracking-wide uppercase hover:bg-[var(--t-accent)] hover:text-[var(--t-accent-fg)] transition-colors"
                                >
                                    {t("business_page.header.order_online_button", "Order Online")}
                                </button>
                            )}
                        </div>
                    )}
                </div>
            </header>

            {/* Live status / rating / map */}
            <section className={`${SECTION_CONTAINER} py-16 border-t border-[var(--t-border)]`}>
                <BusinessDetailsInfoCards profile={profile} />
            </section>

            {/* Gallery — a slow, stately plaque rail: one arch centered at a
               time, the next and previous peeking in at the sides */}
            {media.length > 1 && (
                <section className="px-6 py-16 border-t border-[var(--t-border)] overflow-hidden">
                    <div className={`${SECTION_CONTAINER} !px-0`}>
                        <h2 className="text-2xl font-semibold text-center uppercase tracking-wide mb-10">
                            {t("business_page.gallery.section_title", "Gallery")}
                        </h2>
                        <PhotoProvider>
                            <DepthCarousel
                                items={media.slice(1)}
                                autoplayDelay={5500}
                                depthStyle={(offset) => ({
                                    scale: Math.max(1 - Math.abs(offset) * 0.22, 0.5),
                                    opacity: Math.max(1 - Math.abs(offset) * 0.45, 0.3),
                                    rotateY: Math.max(-28, Math.min(28, -offset * 22)),
                                })}
                                renderItem={(m) => (
                                    <PhotoView key={m.id} src={m.url}>
                                        <div className="w-40 h-52 md:w-56 md:h-72 rounded-t-full overflow-hidden border-2 border-[var(--t-border)] cursor-pointer shadow-lg">
                                            <img src={m.url} alt="" loading="lazy" className="w-full h-full object-cover" />
                                        </div>
                                    </PhotoView>
                                )}
                            />
                        </PhotoProvider>
                    </div>
                </section>
            )}

            {/* Signature dishes — the same arch frame, now flipping over on
               tap/hover to reveal the dish's own description on its reverse */}
            {signatureDishes.length > 0 && (
                <section className="px-6 py-16 border-t border-[var(--t-border)]">
                    <div className={`${SECTION_CONTAINER} !px-0`}>
                        <h2 className="text-2xl font-semibold text-center uppercase tracking-wide mb-10">
                            {t("business_page.signature_dishes.section_title_vall_antiga", "House Favourites")}
                        </h2>
                        <div className="flex flex-wrap justify-center gap-8">
                            {signatureDishes.map((dish) => (
                                <FlipArch key={dish.id} dish={dish} currency={profile.currency} />
                            ))}
                        </div>
                    </div>
                </section>
            )}

            {/* Menu + ordering */}
            {hasMenu && (
                <section id="menu-section" className={`${SECTION_CONTAINER} py-16 border-t border-[var(--t-border)]`}>
                    <BusinessDetailsMenu menu={menu!} business={profile} />
                </section>
            )}

            {/* Reservations */}
            {profile.allowReservations && (
                <section id="reservation-section" className={`${SECTION_CONTAINER} py-16 border-t border-[var(--t-border)]`}>
                    <BusinessDetailsTableReservation businessId={profile.id} />
                </section>
            )}

            {/* Opening hours */}
            {hours.length > 0 && (
                <section id="hours-section" className="px-6 py-16 max-w-2xl mx-auto border-t border-[var(--t-border)]">
                    <h2 className="text-2xl font-semibold text-center uppercase tracking-wide mb-10">
                        {t("business_page.timing.section_title", "Opening Hours")}
                    </h2>
                    <div className="border border-[var(--t-border)] bg-[var(--t-muted)] p-8 divide-y divide-[var(--t-border)]">
                        {hours.map((day) => (
                            <div key={day.id} className="flex justify-between items-center py-3">
                                <span className="capitalize font-medium">{t(`shared.days.${day.day.toLowerCase()}`, day.day)}</span>
                                {day.isClosed ? (
                                    <span className="italic text-[var(--t-muted-fg)]">{t("business_page.timing.closed", "Closed")}</span>
                                ) : (
                                    <span className="text-right text-sm">
                                        {day.periods.map((p) => (
                                            <span key={p.id} className="block">{formatOpeningPeriod(p)}</span>
                                        ))}
                                    </span>
                                )}
                            </div>
                        ))}
                    </div>
                </section>
            )}

            {/* Reviews */}
            <section id="reviews-section" className={`${SECTION_CONTAINER} py-16 border-t border-[var(--t-border)]`}>
                <BusinessDetailsReviews businessId={profile.id} businessName={profile.name} />
            </section>

            {/* Contact / footer */}
            <footer className="px-6 py-16 border-t border-[var(--t-border)] bg-[var(--t-muted)]">
                <div className="max-w-3xl mx-auto text-center space-y-5">
                    <div className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm">
                        {addressLabel && <span className="inline-flex items-center gap-2"><MapPin size={16} className="text-[var(--t-accent)]" /> {addressLabel}</span>}
                        {profile.phone && <span className="inline-flex items-center gap-2"><Phone size={16} className="text-[var(--t-accent)]" /> {profile.phone}</span>}
                        {profile.email && <span className="inline-flex items-center gap-2"><Mail size={16} className="text-[var(--t-accent)]" /> {profile.email}</span>}
                    </div>
                    <div className="flex items-center justify-center gap-3">
                        {profile.facebook && (
                            <a href={profile.facebook} target="_blank" rel="noreferrer" className="w-10 h-10 rounded-full border-2 border-[var(--t-accent)] text-[var(--t-accent)] flex items-center justify-center">
                                <Facebook size={16} />
                            </a>
                        )}
                        {profile.instagram && (
                            <a href={profile.instagram} target="_blank" rel="noreferrer" className="w-10 h-10 rounded-full border-2 border-[var(--t-accent)] text-[var(--t-accent)] flex items-center justify-center">
                                <Instagram size={16} />
                            </a>
                        )}
                        {profile.website && (
                            <a href={profile.website} target="_blank" rel="noreferrer" className="w-10 h-10 rounded-full border-2 border-[var(--t-accent)] text-[var(--t-accent)] flex items-center justify-center">
                                <Globe size={16} />
                            </a>
                        )}
                    </div>
                </div>
            </footer>
        </main>
    );
}
