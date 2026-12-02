import SectionVisibilityHelper from '@/components/helpers/SectionVisibilityHelper';
import FeaturesSection from '@/components/landing/FeaturesSection';
import IntegrationSection from '@/components/landing/IntegrationSection';
import InventoryManagementFeature from '@/components/landing/InventoryManagementFeature';
import LandingFaqSection from '@/components/landing/LandingFaqSection';
import LandingFooter from '@/components/landing/LandingFooter';
import LandingHero from '@/components/landing/LandingHero';
import LandingStatsBar from '@/components/landing/LandingStatsBar';
import LandingPricingSection from '@/components/landing/LandingPricingSection';
import ProblemSolutionSection from '@/components/landing/ProblemSolutionSection';
import StaffManagementFeature from '@/components/landing/StaffManagementFeature';
import WebsiteFooter from '@/components/shared/WebsiteFooter';
import { useSectionObserver } from '@/hooks/useSectionObserver';
import { ClientOnly } from 'vike-react/ClientOnly'
import LandingHeader from "@/components/landing/LandingHeader";
import ScrollArrow from "@/components/landing/AnimatedScrollArrow";


const ScrollMoreArrow = () => {
  return <div
    className='flex justify-center py-6 md:py-10'
  >
    <ClientOnly>
      <ScrollArrow />
    </ClientOnly>
  </div>

}

export default function Page() {

  const sectionIds = ["home", "features", "prob_solution", "integration", "pricing", "faq"];

  const activeTag = useSectionObserver(sectionIds);

  return (
    <div
      className='scroll-container max-w-screen overflow-hidden'
    >
      <ClientOnly>
        <LandingHeader
          activeTag={activeTag}
          liveAuthCheck
        />
      </ClientOnly>
      {/* KAN-122: no <main> landmark before this — screen reader/keyboard users had no way
          to jump past the header+nav straight to content (the skip link in LayoutDefault
          targets this id). */}
      <main
        id='main'
        className='pt-50 md:pt-20 gap-10 flex flex-col'
      >
        <div
          id='home'
        >

          <LandingHero />
          <ScrollMoreArrow />
        </div>

        <LandingStatsBar />

        <div
          id='features'
        >
          <FeaturesSection />
          <InventoryManagementFeature />
          <StaffManagementFeature />
        </div>
        <div
          id='prob_solution'
          className='pt-10 pb-10'
        >
          <ProblemSolutionSection />
        </div>
        <div
          id='integration'
        >
          <IntegrationSection />
        </div>
        <div
          id='pricing'
        >
          <LandingPricingSection />
        </div>
        <div
          id='faq'
        >
          <LandingFaqSection />
        </div>

      </main>
      <WebsiteFooter />
    </div>
  );
}
