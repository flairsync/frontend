import React, { useEffect } from "react";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { usePageContext } from "vike-react/usePageContext";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { navigate } from "vike/client/router";
import { AnalyticsDashboard } from "@/components/analytics/AnalyticsDashboard";
import { WelcomeChecklist } from "@/components/management/dashboard/WelcomeChecklist";

const OwnerDashboardPage: React.FC = () => {
    const { routeParams, urlParsed } = usePageContext();
    const businessId = routeParams.id;
    // KAN-136: was hardcoded "Dashboard", while the breadcrumb (features/navigation/
    // taskRegistry.ts, tile key "dashboard") renders simple_mode.tiles.dashboard.label,
    // which is "Overview" — same page, two different names depending where you looked.
    // Share the one key so they can't drift again.
    const { t } = useTranslation("management");

    // KAN-136: jobs/+guard.ts and marketplace/+guard.ts redirect here with
    // ?unavailable=<feature> instead of bouncing silently — surface that as a toast
    // once, then drop the param so a refresh/share of the URL doesn't repeat it.
    const unavailable = urlParsed.search?.unavailable;
    useEffect(() => {
        if (unavailable !== "hiring" && unavailable !== "marketplace") return;
        toast.info(t(`owner_dashboard.unavailable_feature.${unavailable}`));
        navigate(`/manage/${businessId}/owner/dashboard`, { overwriteLastHistoryEntry: true });
    }, [unavailable, businessId]);

    return (
        <div className="space-y-6">
            <h1 className="text-3xl font-bold tracking-tight">{t("simple_mode.tiles.dashboard.label")}</h1>

            <Separator />

            {businessId ? (
                <div className="space-y-6">
                    <WelcomeChecklist businessId={businessId} />
                    <AnalyticsDashboard businessId={businessId} showTimeFilter={false} />
                </div>
            ) : (
                <div>Loading dashboard...</div>
            )}
        </div>
    );
};

export default OwnerDashboardPage;
