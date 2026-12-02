import "./style.css";
import "nprogress/nprogress.css";

import "./tailwind.css";
import 'react-photo-view/dist/react-photo-view.css';
import "@/translations/i18n"
import { useTranslation } from "react-i18next";
import { ClientOnly } from "vike-react/ClientOnly";
import ThemeProvider from "@/components/shared/theme-provider";
import TextSizeProvider from "@/components/shared/text-size-provider";
// Deliberately NOT clientOnly: the management shells branch on uiMode during
// SSR, so this has to render on the server or every manage page flashes the
// wrong navigation before hydration.
import UiModeProvider from "@/components/shared/ui-mode-provider";
import { Toaster } from "@/components/ui/sonner"
import { SystemErrorOverlay } from "@/features/system-errors/SystemErrorOverlay";
import { ErrorBoundary } from "@/components/shared/ErrorBoundary";
import UpgradeModal from "@/components/subscriptions/UpgradeModal";
import DinerModeWatcher from "@/components/diner-mode/DinerModeWatcher";
import ClockedInBanner from "@/components/shift-tracking/ClockedInBanner";
import { TourProvider } from "@/features/tour/components/TourProvider";
import CookieConsentBanner from "@/components/shared/CookieConsentBanner";
import BetaModeBanner from "@/components/shared/BetaModeBanner";
import PasswordBreachBanner from "@/components/shared/PasswordBreachBanner";
import RadixPointerEventsGuard from "@/components/shared/RadixPointerEventsGuard";

export default function LayoutDefault({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation("common");
  return (
    <UiModeProvider>
      <ClientOnly>
        <ThemeProvider
          defaultTheme="light"
          storageKey="vite-ui-theme"

        >
          <TextSizeProvider>
            {/* KAN-122: skip link — hidden until keyboard-focused, then jumps past the
                header/nav straight to a page's #main landmark. Pages that haven't added a
                #main yet just get a no-op link (next focus target wins instead); adding one
                is itself the real fix on each page, not something this link can force. */}
            <a
              href="#main"
              className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[9999] focus:rounded-md focus:bg-background focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-foreground focus:shadow-lg focus:ring-2 focus:ring-ring"
            >
              {t("shared.skip_to_content", "Skip to content")}
            </a>
            <ErrorBoundary>
              {children}
            </ErrorBoundary>
            <DinerModeWatcher />
            <ClockedInBanner />
            <Toaster />
            <UpgradeModal />
            <SystemErrorOverlay />
            <TourProvider />
            <CookieConsentBanner />
            <BetaModeBanner />
            <PasswordBreachBanner />
            <RadixPointerEventsGuard />
          </TextSizeProvider>
        </ThemeProvider>
      </ClientOnly>
    </UiModeProvider>
  );
}

