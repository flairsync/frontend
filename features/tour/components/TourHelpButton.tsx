import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Compass, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useTourStore } from '../tourStore';

const REST_SIZE = 44; // h-11/w-11
const CORNER_MARGIN = 24; // bottom-6/left-6
const CLEARANCE = 12;

export function TourHelpButton() {
  const { t } = useTranslation();
  const registeredSteps = useTourStore((s) => s.registeredSteps);
  const isActive = useTourStore((s) => s.isActive);
  const startTour = useTourStore((s) => s.startTour);
  const endTour = useTourStore((s) => s.endTour);

  const hasSteps = !!registeredSteps?.length;
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [liftPx, setLiftPx] = useState(0);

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

  // KAN-113: per-page bottom padding only keeps this clear of content at the very end
  // of the document — it does nothing for a mid-page primary action (e.g. an accordion
  // section's own Save button) that happens to scroll into this exact corner. Instead of
  // guessing every page's layout, actually check what's sitting under the button's rest
  // position and lift it above that element's top edge whenever something is there.
  //
  // KAN-113 follow-up (QA round 15): restricting the blocker search to interactive
  // elements (button/link/role=button) caught Save buttons but missed plain row/field
  // labels ("Tax Configuration", "Allow Takeaway Ordering") sitting at the same spot —
  // those aren't interactive, so the old check never found them and never lifted. A
  // label is still something the button must not sit on top of, so any element that
  // renders its own visible text at that point counts as a blocker too, not just ones
  // with a click handler.
  useEffect(() => {
    if (!hasSteps || dismissed) return;

    const hasOwnVisibleText = (el: Element) =>
      Array.from(el.childNodes).some(
        (node) => node.nodeType === Node.TEXT_NODE && !!node.textContent?.trim(),
      );

    const findBlockerAt = (x: number, y: number): DOMRect | null => {
      const hits = document.elementsFromPoint(x, y);
      for (const el of hits) {
        if (wrapperRef.current?.contains(el)) continue;
        const interactiveAncestor = el.closest('button, a[href], [role="button"]') as HTMLElement | null;
        if (interactiveAncestor) return interactiveAncestor.getBoundingClientRect();
        if (hasOwnVisibleText(el)) return el.getBoundingClientRect();
      }
      return null;
    };

    const recalc = () => {
      const vh = window.innerHeight;
      const vw = window.innerWidth;
      // KAN-113 (QA round 16): a single center point missed a row label whose own box only
      // partially overlapped the button's rest footprint (e.g. a short "Opening hours &
      // details" row label sitting along one edge of the 44x44 box rather than dead center).
      // Sample the box's corners and center instead of just the middle, and clear the
      // furthest blocker found at any of them.
      const left = Math.min(CORNER_MARGIN, vw - 1);
      const right = Math.min(CORNER_MARGIN + REST_SIZE, vw - 1);
      const top = Math.max(vh - CORNER_MARGIN - REST_SIZE, 0);
      const bottom = Math.max(vh - CORNER_MARGIN, 0);
      const samplePoints: [number, number][] = [
        [left, top], [right, top],
        [left, bottom], [right, bottom],
        [(left + right) / 2, (top + bottom) / 2],
      ];

      let blockerRect: DOMRect | null = null;
      for (const [x, y] of samplePoints) {
        const hit = findBlockerAt(x, y);
        if (hit && (!blockerRect || hit.top < blockerRect.top)) blockerRect = hit;
      }

      if (!blockerRect) {
        setLiftPx(0);
        return;
      }
      setLiftPx(Math.max(0, vh - blockerRect.top + CLEARANCE));
    };

    // elementsFromPoint + getBoundingClientRect on every raw mutation/scroll event
    // would be wasteful (and MutationObserver fires on this very button's own style
    // changes) — one rAF-coalesced recalc per frame is plenty for something that
    // only needs to track where the viewport/layout currently stands.
    let frame: number | null = null;
    const schedule = () => {
      if (frame !== null) return;
      frame = requestAnimationFrame(() => {
        frame = null;
        recalc();
      });
    };

    schedule();
    window.addEventListener('scroll', schedule, { passive: true, capture: true });
    window.addEventListener('resize', schedule);
    // Catches layout shifts with no scroll/resize event at all (accordion expand,
    // async content load) without needing every call site to report back.
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { attributes: true, childList: true, subtree: true });

    return () => {
      if (frame !== null) cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule, { capture: true });
      window.removeEventListener('resize', schedule);
      observer.disconnect();
    };
  }, [hasSteps, dismissed]);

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
          ref={wrapperRef}
          // Several pages (e.g. the Rota) put their primary action — Publish,
          // Save — in that same bottom-right corner, either in-flow near the
          // page's end or in their own sticky footer. bottom-24 floats this
          // well clear of both, instead of sitting on top of them.
          //
          // KAN-113: liftPx additionally clears whatever the collision check above
          // found sitting under the button's rest position right now (a mid-page
          // Save button that scrolled into this corner, a sticky action bar, etc).
          className="fixed left-6 z-[9990] flex items-center group"
          style={{ bottom: 24 + liftPx }}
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
