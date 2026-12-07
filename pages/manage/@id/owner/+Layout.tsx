import React, { useEffect, useState } from 'react'
import { navigate } from 'vike/client/router'

import { usePageContext } from 'vike-react/usePageContext';

import { AppSidebar } from "@/components/app-sidebar"
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Separator } from "@/components/ui/separator"
import {
    SidebarInset,
    SidebarProvider,
    SidebarTrigger,
} from "@/components/ui/sidebar"
import { BusinessOwnerManagementSidebar } from '@/components/management/BusinessOwnerManagementSidebar';
import { QuickLinksDropdown } from '@/components/management/QuickLinksDropdown';
import { AlertsBell } from '@/components/management/AlertsBell';
import { TourHeaderButton } from '@/features/tour/components/TourHeaderButton';
import { UiModeToggle } from '@/components/shared/UiModeToggle';
import { useUiMode } from '@/components/shared/ui-mode-provider';
import SimpleActionBar from '@/components/management/simple/SimpleActionBar';
import { getTileForPathname } from '@/features/navigation/taskRegistry';
import TaskSearchDialog from '@/components/management/simple/TaskSearchDialog';
import HeaderProfileAvatar from '@/components/shared/HeaderProfileAvatar';
import i18next from 'i18next';
import { useTranslation } from 'react-i18next';
import { useMyBusiness } from '@/features/business/useMyBusiness';
import BusinessStatusPill from '@/components/management/BusinessStatusPill';
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from '@/components/ui/tooltip';

import { Home, Loader, TriangleAlert, ExternalLink } from 'lucide-react';
import { FISCAL_ID_REQUIRED_COUNTRIES } from '@/utils/taxId';

// Page names come from the task registry, so the breadcrumb, the launcher tile
// and the page's own heading can't drift apart — and it's translated, which the
// hardcoded English map this replaced was not.
function useCurrentPageLabel(urlPathname: string | undefined): string {
    const { t } = useTranslation("management");
    const tile = getTileForPathname(urlPathname ?? "", "owner");
    return tile ? t(tile.labelKey) : t("simple_mode.tiles.dashboard.label");
}


const ManagePagesLayout = ({ children }: { children: React.ReactNode }) => {

    const {
        i18n,
        t
    } = useTranslation("management");
    const {
        routeParams,
        data,
        urlPathname,
        isBackwardNavigation
    } = usePageContext();

    // This layout persists across navigations within /owner/*, so its scroll
    // container keeps whatever scrollTop the previous page left it at, and the
    // browser's own scroll-restoration only tracks window.scrollY, not this
    // inner div. Reset to top on a normal (PUSH) navigation, e.g. the Home
    // breadcrumb. On back/forward (POP), restore whatever scrollTop that
    // pathname last had — tracked continuously via onScroll below, since by
    // the time this effect runs the container's children have already been
    // swapped to the destination page, so there's nothing left here to read
    // the outgoing page's position from (KAN-80 regression: POP landed at 0
    // because nothing was saving/restoring a per-pathname position at all).
    const contentRef = React.useRef<HTMLDivElement>(null);
    const scrollPositions = React.useRef<Map<string, number>>(new Map());
    useEffect(() => {
        if (isBackwardNavigation) {
            const saved = urlPathname ? scrollPositions.current.get(urlPathname) : undefined;
            requestAnimationFrame(() => {
                contentRef.current?.scrollTo(0, saved ?? 0);
            });
        } else {
            contentRef.current?.scrollTo(0, 0);
        }
    }, [urlPathname, isBackwardNavigation]);
    const handleContentScroll = () => {
        if (urlPathname && contentRef.current) {
            scrollPositions.current.set(urlPathname, contentRef.current.scrollTop);
        }
    };

    const { isSimple } = useUiMode();
    const currentPageLabel = useCurrentPageLabel(urlPathname);
    // Easy View drops the sidebar entirely: its navigation is the Home launcher
    // plus the action bar, and leaving a 34-item sidebar alongside them would
    // re-introduce exactly the wall of links we're trying to get away from.
    const onHomePage = urlPathname?.includes("/owner/home") ?? false;


    const {
        myBusinessFullDetails,
        fetchingMyBusinessFullDetails,
        businessLoadError,
        updateMyBusinessStatus,
        updatingMyBusinessStatus,
    } = useMyBusiness(routeParams.id);

    useEffect(() => {
        if (businessLoadError) {
            navigate('/manage/overview');
        }
    }, [businessLoadError]);





    const [sidebarOpen, setsidebarOpen] = useState(true);


    if (!i18n.isInitialized || fetchingMyBusinessFullDetails || businessLoadError) return (
        <div className="flex items-center justify-center h-screen w-full">
            <div className="flex flex-col items-center gap-2">
                <Loader className="h-8 w-8 animate-spin" />
            </div>
        </div>
    )
    return (
        <div>

            <SidebarProvider
                onOpenChange={setsidebarOpen}
                open={sidebarOpen}
                className="flex h-screen w-full overflow-hidden "
            >
                {!isSimple && (
                    <BusinessOwnerManagementSidebar
                        businessId={routeParams.id}
                        className={`relative hidden md:flex  flex-col ${sidebarOpen ? "w-64" : "w-0"}  `}
                    />
                )}
                <SidebarInset className="min-w-0 overflow-hidden">
                    <header className="flex h-16 shrink-0 items-center gap-2 border-b px-4">
                        {isSimple ? (
                            <a
                                href={`/manage/${routeParams.id}/owner/home`}
                                className={`-ml-1 flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-medium transition-colors ${onHomePage
                                    ? "text-foreground"
                                    : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                                    }`}
                            >
                                <Home className="h-4 w-4" />
                                <span className="hidden whitespace-nowrap sm:inline">{t('owner_layout.home')}</span>
                            </a>
                        ) : (
                            <SidebarTrigger className="-ml-1" />
                        )}
                        <Separator
                            orientation="vertical"
                            className="mr-2 data-[orientation=vertical]:h-4"
                        />
                        <Breadcrumb className="min-w-0 flex-shrink">
                            <BreadcrumbList className="min-w-0 flex-nowrap overflow-hidden">
                                <BreadcrumbItem className="hidden md:flex items-center gap-2 min-w-0">
                                    {/* Usability audit (QA Test Report follow-up, 2026-11-25): this row sits
                                        in a fixed-height (h-16) header with flex-nowrap + overflow-hidden on
                                        the parent BreadcrumbList, and has grown a tax-warning icon, a
                                        draft/live pill, a public-page link and a status pill since this
                                        layout was first built (C4/B16 fixes) — an unbounded business name
                                        here can silently push those badges past the clipped edge. Truncating
                                        it keeps the badges that follow it visible regardless of name length. */}
                                    <BreadcrumbLink
                                        href={`/manage/${routeParams.id}/owner/home`}
                                        className="truncate max-w-[140px] sm:max-w-[220px]"
                                        title={myBusinessFullDetails?.name}
                                    >
                                        {myBusinessFullDetails?.name}
                                    </BreadcrumbLink>
                                    {!fetchingMyBusinessFullDetails
                                        && myBusinessFullDetails
                                        && myBusinessFullDetails.country?.code
                                        && FISCAL_ID_REQUIRED_COUNTRIES.has(myBusinessFullDetails.country.code)
                                        && !myBusinessFullDetails.taxIdNumber && (
                                        <TooltipProvider>
                                            <Tooltip>
                                                <TooltipTrigger asChild>
                                                    <button
                                                        type="button"
                                                        onClick={() => navigate(`/manage/${routeParams.id}/owner/settings?section=tax`)}
                                                        className="inline-flex items-center justify-center rounded-full p-1 text-amber-600 hover:bg-amber-500/10 transition-colors cursor-pointer"
                                                    >
                                                        <TriangleAlert className="w-4 h-4" />
                                                    </button>
                                                </TooltipTrigger>
                                                <TooltipContent>
                                                    {t('owner_layout.tax_id_tooltip', {
                                                        taxIdLabel: myBusinessFullDetails.country.code === "AD" ? "NRT" : "NIF/CIF",
                                                    })}
                                                </TooltipContent>
                                            </Tooltip>
                                        </TooltipProvider>
                                    )}
                                    {!fetchingMyBusinessFullDetails && myBusinessFullDetails && (
                                        myBusinessFullDetails.isPublished ? (
                                            // KAN-121: green-700 on this 10% green tint measured ~4.35:1, short of
                                            // WCAG's 4.5:1 floor — green-800 clears it without changing the tint.
                                            <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-green-500/10 text-green-800 border border-green-500/20 font-medium">
                                                <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                                                {t('owner_layout.status.live')}
                                            </span>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() => navigate(`/manage/${routeParams.id}/owner/settings?section=general-info`)}
                                                className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-700 border border-amber-500/20 font-medium hover:bg-amber-500/20 transition-colors cursor-pointer"
                                                title={t('owner_layout.status.draft_tooltip')}
                                            >
                                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                                                {t('owner_layout.status.draft')}
                                            </button>
                                        )
                                    )}
                                    {!fetchingMyBusinessFullDetails && myBusinessFullDetails && (
                                        <TooltipProvider>
                                            <Tooltip>
                                                <TooltipTrigger asChild>
                                                    <a
                                                        href={`/business/${myBusinessFullDetails.slug || myBusinessFullDetails.id}`}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        aria-label={t('owner_layout.view_public_page')}
                                                        className="inline-flex items-center justify-center rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                                                    >
                                                        <ExternalLink className="w-4 h-4" />
                                                    </a>
                                                </TooltipTrigger>
                                                <TooltipContent>{t('owner_layout.view_public_page')}</TooltipContent>
                                            </Tooltip>
                                        </TooltipProvider>
                                    )}
                                    {!fetchingMyBusinessFullDetails && myBusinessFullDetails && (
                                        <BusinessStatusPill
                                            status={myBusinessFullDetails.status as any}
                                            isOpen={myBusinessFullDetails.isOpen}
                                            canEdit
                                            saving={updatingMyBusinessStatus}
                                            onChange={(status) => updateMyBusinessStatus(status)}
                                        />
                                    )}
                                </BreadcrumbItem>
                                <BreadcrumbSeparator className="hidden md:block" />
                                <BreadcrumbItem className="min-w-0">
                                    <BreadcrumbPage className="truncate">{currentPageLabel}</BreadcrumbPage>
                                </BreadcrumbItem>
                            </BreadcrumbList>
                        </Breadcrumb>
                        {/* KAN-134 extra: these controls have fixed, known widths (icon buttons plus
                            one short label) — letting the flex row shrink them was how "Easy view"'s
                            label ended up wrapping onto a second line around 935px with a long
                            breadcrumb. shrink-0 keeps them at natural size so the breadcrumb (which
                            already truncates via BreadcrumbPage's `truncate`) gives up the space instead. */}
                        <div className="flex flex-1 shrink-0 items-center justify-end gap-1 mr-0 sm:mr-10">
                            <TaskSearchDialog businessId={routeParams.id} role="owner" />
                            <TourHeaderButton />
                            <UiModeToggle />
                            <AlertsBell businessId={routeParams.id} />
                            {!isSimple && (
                                <QuickLinksDropdown businessId={routeParams.id} role="owner" />
                            )}
                            <HeaderProfileAvatar />
                        </div>
                    </header>
                    <div ref={contentRef} onScroll={handleContentScroll} className="flex flex-1 flex-col gap-4 overflow-y-auto overflow-x-hidden p-4 pb-24 min-w-0">
                        {isSimple && !onHomePage && (
                            <SimpleActionBar
                                businessId={routeParams.id}
                                role="owner"
                                pathname={urlPathname ?? ""}
                            />
                        )}
                        {children}
                    </div>
                </SidebarInset>
            </SidebarProvider>
        </div>

    )
}

export default ManagePagesLayout




/*  <div className="flex min-h-screen">
      
           <PublicFeedHeader />
           <div
               className="flex min-h-screen pt-14 w-full"
           >
             
               <aside className="w-64 border-r bg-sidebar text-sidebar-foreground p-4">
                   <h2 className="text-lg font-bold mb-4">Business name</h2>
                   <nav className="space-y-2">
                       {ownerMenuItems.map(({ key, label, icon: Icon }) => (
                           <a key={key} href={`/manage/${routeParams.id}/owner/${key}`}>
                               <button
                                   className="flex items-center w-full gap-2 rounded-lg px-3 py-2 text-sm font-medium 
                    hover:bg-sidebar-accent hover:text-sidebar-accent-foreground 
                    hover:cursor-pointer hover:scale-105 transition-all ease-in-out duration-300"
                               >
                                   <Icon className="w-4 h-4" />
                                   {label}
                               </button>
                           </a>
                       ))}
                   </nav>
               </aside>
 
               <main className="flex-1 p-6 bg-muted/30">{children}</main>
           </div>
 
       </div> */