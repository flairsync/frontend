import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Compass, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useTourStore } from '../tourStore';

export function TourHelpButton() {
  const { t } = useTranslation();
  const registeredSteps = useTourStore((s) => s.registeredSteps);
  const isActive = useTourStore((s) => s.isActive);
  const startTour = useTourStore((s) => s.startTour);
  const endTour = useTourStore((s) => s.endTour);

  const hasSteps = !!registeredSteps?.length;

  // P1-18 (QA round 4, 2026-11-19): bottom-24/right-6 still wasn't enough clearance on short
  // pages (e.g. Staff -> Invitations, where the table's own pagination row also lands in that
  // corner) — every other bottom-right occupant this was dodging (primary action buttons,
  // table pagination, the toast stack, which also defaults to bottom-right) lives on the
  // right, so move to the bottom-LEFT corner instead of chasing offsets on the right one.
  // Dismissing hides it for this page view; it reappears on the next page that registers
  // steps, rather than needing a persisted preference for something this low-stakes.
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => {
    setDismissed(false);
  }, [registeredSteps]);

  const handleClick = () => {
    if (isActive) {
      endTour();
    } else if (registeredSteps) {
      startTour(registeredSteps);
    }
  };

  return (
    <AnimatePresence>
      {hasSteps && !dismissed && (
        <motion.div
          // Several pages (e.g. the Rota) put their primary action — Publish,
          // Save — in that same bottom-right corner, either in-flow near the
          // page's end or in their own sticky footer. bottom-24 floats this
          // well clear of both, instead of sitting on top of them.
          className="fixed bottom-6 left-6 z-[9990] flex items-center group"
          initial={{ opacity: 0, y: 16, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.9 }}
          transition={{ type: 'spring', stiffness: 320, damping: 26 }}
        >
          {/* Idle pulse ring — only shows when tour is not active */}
          {!isActive && (
            <span className="absolute inset-0 rounded-full bg-primary/25 group-hover:animate-ping pointer-events-none" />
          )}

          {/* KAN-113: idle, this used to be a full pill (icon + label) at rest, which was
              wide/tall enough to land on top of in-page Save buttons that happen to fall
              into this same bottom-left corner once an accordion section expands (global
              bottom padding on the scroll container only helps overlaps at the very end
              of the page, not a mid-page one). Collapsing to a round icon-only button at
              rest — label only reveals on hover/focus, like a standard FAB — shrinks the
              footprint instead of trying to guess every page's layout. */}
          <motion.button
            onClick={handleClick}
            aria-label={isActive ? t('tour_help_button.end') : t('tour_help_button.start')}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className={`
              group/btn relative flex items-center gap-2 rounded-full shadow-lg
              h-11 w-11 hover:w-auto hover:px-4 focus-visible:w-auto focus-visible:px-4
              text-sm font-medium transition-[width,padding] duration-200
              justify-center hover:justify-start focus-visible:justify-start
              ring-1 ring-white/10 overflow-hidden
              ${isActive
                ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90'
                : 'bg-primary text-primary-foreground hover:bg-primary/90'
              }
            `}
          >
            <motion.span
              key={isActive ? 'active' : 'idle'}
              initial={{ rotate: -30, opacity: 0 }}
              animate={{ rotate: 0, opacity: 1 }}
              transition={{ duration: 0.2 }}
              className="flex items-center shrink-0"
            >
              {isActive ? <X size={15} /> : <Compass size={15} />}
            </motion.span>

            <span className="hidden group-hover/btn:inline group-focus-visible/btn:inline overflow-hidden whitespace-nowrap">
              {isActive ? t('tour_help_button.end') : t('tour_help_button.start')}
            </span>
          </motion.button>

          {!isActive && (
            <button
              type="button"
              onClick={() => setDismissed(true)}
              aria-label={t('tour_help_button.dismiss')}
              className="absolute -top-2 -right-2 flex items-center justify-center w-5 h-5 rounded-full bg-muted text-muted-foreground shadow ring-1 ring-border hover:bg-muted/80 opacity-0 group-hover:opacity-100 transition-opacity"
            >
              <X size={11} />
            </button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
