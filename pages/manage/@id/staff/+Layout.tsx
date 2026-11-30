export { ManagePagesLayout }

import React, { useState, useEffect } from 'react'



import {
    Settings,
    SlidersHorizontal,
    LayoutDashboard,
    CreditCard,
    Users,
    Utensils,
    ShoppingBag,
    BarChart3,
    Plug,
} from "lucide-react";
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
import PublicFeedHeader from '@/components/feed/PublicFeedHeader';
import HeaderProfileAvatar from '@/components/shared/HeaderProfileAvatar';
import { StaffMemberSidebar } from '@/components/staff/StaffMemberSidebar';
import { UiModeToggle } from '@/components/shared/UiModeToggle';
import { useUiMode } from '@/components/shared/ui-mode-provider';
import SimpleActionBar from '@/components/management/simple/SimpleActionBar';
import { getTileForPathname } from '@/features/navigation/taskRegistry';
import TaskSearchDialog from '@/components/management/simple/TaskSearchDialog';
import { usePermissions } from '@/features/auth/usePermissions';
import { useBusinessStatus } from '@/features/business/useBusinessStatus';
import BusinessStatusPill from '@/components/management/BusinessStatusPill';
import { Home, Loader, ShieldAlert, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useTranslation } from 'react-i18next';




const ManagePagesLayout = ({ children }: { children: React.ReactNode }) => {
    const { t } = useTranslation("management");
    const {
        routeParams,
        urlPathname,
        isBackwardNavigation,
    } = usePageContext();

    // KAN-80: this layout persists across navigations within /staff/*, so its scroll
    // container (below) keeps whatever scrollTop the previous page left it at — e.g. the
    // Home breadcrumb landing on staff/home still scrolled ~850px. Mirrors the owner-side
    // fix: reset to top on a normal (PUSH) navigation; on back/forward (POP), restore the
    // scrollTop this pathname last had — the browser's own scroll restoration only covers
    // window.scrollY, not this inner div, so without tracking it per pathname ourselves POP
    // always landed at 0 (regression: that's what's being fixed here, not the opposite).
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

    const { isLoading: loadingPermissions, permissions, hasPermission } = usePermissions(routeParams.id);
    const canViewOpeningHours = hasPermission("OPENING_HOURS", "read");
    const { businessStatus, updateBusinessStatus, updatingBusinessStatus } = useBusinessStatus(
        canViewOpeningHours ? routeParams.id : null
    );

    const [sidebarOpen, setsidebarOpen] = useState(true);
    const { isSimple } = useUiMode();
    // Was hardcoded to "Dashboard" on every page. Same registry as the owner
    // side, so the breadcrumb matches the tile and the page heading.
    const currentTile = getTileForPathname(urlPathname, "staff");
    const currentPageLabel = currentTile
        ? t(currentTile.labelKey)
        : t("staff_layout.dashboard_breadcrumb");
    const onHomePage = urlPathname.endsWith('/home');

    if (loadingPermissions) {
        return (
            <div className="flex h-screen w-full items-center justify-center">
                <Loader className="h-10 w-10 animate-spin text-blue-600" />
            </div>
        );
    }

    const isAwaysAllowedPage =
        urlPathname.endsWith('/dashboard') ||
        urlPathname.endsWith('/shifts') ||
        // The launcher only ever renders tiles this person has permission for,
        // so it's safe — and it's the screen that shows them what they *can* open.
        urlPathname.endsWith('/home');

    const hasAnyPermission = permissions && Object.values(permissions).some((p: any) => p.read || p.create || p.update || p.delete);

    if (!isAwaysAllowedPage && !hasAnyPermission) {
        return (
            <div className="flex h-screen w-full flex-col items-center justify-center space-y-4 p-6 text-center">
                <ShieldAlert className="h-16 w-16 text-destructive" />
                <h1 className="text-2xl font-bold">{t("staff_layout.access_denied_title")}</h1>
                <p className="text-muted-foreground max-w-md">
                    {t("staff_layout.access_denied_message")}
                </p>
                <a href="/manage/professional-profile">
                    <Button>{t("staff_layout.go_to_professional_profile")}</Button>
                </a>
            </div>
        );
    }
    return (
        <div>

            <SidebarProvider
                onOpenChange={setsidebarOpen}
                open={sidebarOpen}
                className="flex h-screen w-full overflow-hidden "
            >
                {!isSimple && (
                    <StaffMemberSidebar
                        businessId={routeParams.id}
                        className={`relative hidden md:flex  flex-col ${sidebarOpen ? "w-64" : "w-0"}  `}
                    />
                )}
                <SidebarInset className="min-w-0 overflow-hidden">
                    <header className="flex h-16 shrink-0 items-center gap-2 border-b px-4">
                        {isSimple ? (
                            <a
                                href={`/manage/${routeParams.id}/staff/home`}
                                className={`-ml-1 flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-medium transition-colors ${onHomePage
                                    ? "text-foreground"
                                    : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                                    }`}
                            >
                                <Home className="h-4 w-4" />
                                <span className="hidden sm:inline">Home</span>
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
                                <BreadcrumbItem className="hidden md:flex items-center gap-2">
                                    <BreadcrumbLink href="/manage">
                                        {t("staff_layout.business_name_breadcrumb")}
                                    </BreadcrumbLink>
                                    {businessStatus && (
                                        <BusinessStatusPill
                                            status={businessStatus.status}
                                            isOpen={businessStatus.isOpen}
                                            canEdit={hasPermission("OPENING_HOURS", "update")}
                                            saving={updatingBusinessStatus}
                                            onChange={(status) => updateBusinessStatus(status)}
                                        />
                                    )}
                                </BreadcrumbItem>
                                <BreadcrumbSeparator className="hidden md:block" />
                                <BreadcrumbItem className="min-w-0">
                                    <BreadcrumbPage className="truncate">{currentPageLabel}</BreadcrumbPage>
                                </BreadcrumbItem>
                            </BreadcrumbList>
                        </Breadcrumb>
                        <div
                            className='flex flex-1 items-center justify-end gap-1 mr-0 sm:mr-10'
                        >
                            <TaskSearchDialog businessId={routeParams.id} role="staff" />
                            <UiModeToggle />
                            {!isSimple && (
                                <QuickLinksDropdown businessId={routeParams.id} role="staff" />
                            )}
                            <HeaderProfileAvatar />
                        </div>
                    </header>
                    <div ref={contentRef} onScroll={handleContentScroll} className="flex flex-1 flex-col gap-4 overflow-y-auto overflow-x-hidden p-4 pb-24 min-w-0">
                        {isSimple && !onHomePage && (
                            <SimpleActionBar
                                businessId={routeParams.id}
                                role="staff"
                                pathname={urlPathname}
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