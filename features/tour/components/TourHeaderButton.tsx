import { Compass, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useTourStore } from '../tourStore';

// KAN-113: the floating bottom-left button (TourHelpButton) kept overlapping in-page content
// no matter how its collision detection was tuned — two separate QA rounds (16, 17) found a
// new spot it missed (a row label, then "Save pricing model" on Tax Configuration at
// 935x762). A page's content can be anywhere, so a button floating *over* that content can
// always land on something; the only way to guarantee zero overlap is for it to not float
// over content at all. Every page that registers tour steps is an owner page under this
// layout's own header (see pages/manage/@id/owner/{schedule,attendance,settings,staff}), so
// docking it there — fixed chrome, never scrolls under page content — removes the collision
// entirely instead of chasing it.
export function TourHeaderButton() {
  const { t } = useTranslation();
  const registeredSteps = useTourStore((s) => s.registeredSteps);
  const isActive = useTourStore((s) => s.isActive);
  const startTour = useTourStore((s) => s.startTour);
  const endTour = useTourStore((s) => s.endTour);

  if (!registeredSteps?.length) return null;

  const handleClick = () => {
    if (isActive) {
      endTour();
    } else {
      startTour(registeredSteps);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={isActive ? t('tour_help_button.end') : t('tour_help_button.start')}
      title={isActive ? t('tour_help_button.end') : t('tour_help_button.start')}
      className={`inline-flex items-center justify-center rounded-full p-1.5 transition-colors ${
        isActive
          ? 'text-destructive hover:bg-destructive/10'
          : 'text-muted-foreground hover:bg-muted hover:text-foreground'
      }`}
    >
      {isActive ? <X className="w-4 h-4" /> : <Compass className="w-4 h-4" />}
    </button>
  );
}
