import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { DateRange } from "react-day-picker";
import { startOfWeek, endOfWeek, format, differenceInSeconds, differenceInMinutes } from "date-fns";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import OverviewTab from "@/components/management/attendance/OverviewTab";
import LiveTab from "@/components/management/attendance/LiveTab";
import ReportsTab from "@/components/management/attendance/ReportsTab";
import AbsenceManagementTab from "@/components/management/attendance/AbsenceManagementTab";
import { usePageContext } from "vike-react/usePageContext";
import { useAttendanceLogs } from "@/features/shifts/useAttendance";
import { BusinessAttendanceFilters, AttendanceLifecycleStatus, AttendanceStatus } from "@/models/business/shift/Attendance";
import { Users, Activity, BarChart2, CalendarOff, RefreshCw } from "lucide-react";
import { usePageTour } from "@/features/tour/usePageTour";
import type { TourStep } from "@/features/tour/types";
import { useParamFromAction } from "@/features/navigation/actionBus";

const ATTENDANCE_TOUR_STEPS: TourStep[] = [
    {
        target: '[data-tour="attendance-tab-overview"]',
        title: 'Overview',
        description: 'A filterable table of all clock-in/out records for the selected date range. Filter by employee name, lifecycle status (e.g. pending, approved), or attendance status (e.g. present, late, no-show).',
        position: 'bottom',
    },
    {
        target: '[data-tour="attendance-tab-live"]',
        title: 'Live View',
        description: 'See who is currently clocked in right now. This view updates in real time and is useful during a shift to monitor active staff.',
        position: 'bottom',
    },
    {
        target: '[data-tour="attendance-tab-reports"]',
        title: 'Reports',
        description: 'Aggregate attendance data over a date range — total hours worked, overtime, punctuality trends, and per-employee breakdowns for payroll or compliance.',
        position: 'bottom',
    },
    {
        target: '[data-tour="attendance-tab-absences"]',
        title: 'Absences',
        description: 'Review and manage unexcused absences and no-shows. Mark records as excused, add notes, or escalate for follow-up.',
        position: 'bottom',
    },
]

export default function AttendancePage() {
  usePageTour(ATTENDANCE_TOUR_STEPS);
  const { t } = useTranslation("management");

  const { routeParams } = usePageContext();
  const businessId = routeParams.id as string;

  const [activeTab, setActiveTab] = useState("overview");
  // Easy View's action bar publishes the tab in place rather than navigating.
  useParamFromAction("tab", (tab) => setActiveTab(tab));
  const [isInitialized, setIsInitialized] = useState(false);

  const [dateRange, setDateRange] = useState<DateRange | undefined>({
    from: startOfWeek(new Date(), { weekStartsOn: 1 }),
    to: endOfWeek(new Date(), { weekStartsOn: 1 }),
  });
  const [employeeFilter, setEmployeeFilter] = useState("");
  const [lifecycleFilter, setLifecycleFilter] = useState<AttendanceLifecycleStatus | "all">("all");
  const [statusFilter, setStatusFilter] = useState<AttendanceStatus | "all">("all");

  const filters: BusinessAttendanceFilters = {
    startDate: dateRange?.from ? format(dateRange.from, "yyyy-MM-dd") : undefined,
    endDate: dateRange?.to ? format(dateRange.to, "yyyy-MM-dd") : undefined,
    lifecycleStatus: lifecycleFilter !== "all" ? lifecycleFilter : undefined,
    status: statusFilter !== "all" ? statusFilter : undefined,
    limit: 200,
  };

  const { logs, isLoadingLogs, logsPage, isFetchingLogs, logsUpdatedAt, refetchLogs } = useAttendanceLogs(businessId, filters);

  // Drives the "updated X ago" label — the query data itself only changes on refetch,
  // so without this tick the label would freeze at whatever it said on the last render.
  const [, setClockTick] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => setClockTick((t) => t + 1), 30_000);
    return () => clearInterval(interval);
  }, []);

  const lastUpdatedLabel = (() => {
    if (!logsUpdatedAt) return null;
    const seconds = differenceInSeconds(new Date(), logsUpdatedAt);
    if (seconds < 60) return t("attendance_page.last_updated_just_now");
    const minutes = differenceInMinutes(new Date(), logsUpdatedAt);
    return t("attendance_page.last_updated_minutes_ago", { count: minutes });
  })();

  const filteredLogs = employeeFilter
    ? logs.filter((r) => {
        const name = r.employment
          ? `${r.employment.professionalProfile.firstName} ${r.employment.professionalProfile.lastName}`
          : "";
        return name.toLowerCase().includes(employeeFilter.toLowerCase());
      })
    : logs;

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get("tab");
      if (tab) setActiveTab(tab);
      setIsInitialized(true);
    }
  }, []);

  useEffect(() => {
    if (isInitialized && typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", activeTab);
      window.history.replaceState({}, "", url.toString());
    }
  }, [activeTab, isInitialized]);

  return (
    // pb-24: clears the fixed bottom-left Page Tour button (KAN-113) so it never
    // overlaps this page's own bottom content/actions.
    <div className="space-y-6 pb-24">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h1 className="text-3xl font-bold tracking-tight">{t("attendance_page.heading")}</h1>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            {lastUpdatedLabel && <span className="select-none">{lastUpdatedLabel}</span>}
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 shrink-0"
              onClick={() => refetchLogs()}
              disabled={isFetchingLogs}
              title={t("attendance_page.refresh_button")}
              aria-label={t("attendance_page.refresh_button")}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isFetchingLogs ? "animate-spin" : ""}`} />
            </Button>
          </div>
        </div>
      </div>

      <Separator />

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="w-full flex justify-start overflow-x-auto whitespace-nowrap bg-muted/50 p-1">
            <TabsTrigger data-tour="attendance-tab-overview" value="overview" className="flex-1 px-4 py-2 flex items-center justify-center gap-2">
              <Users className="h-4 w-4" />
              {t("attendance_page.tabs.overview")}
            </TabsTrigger>
            <TabsTrigger data-tour="attendance-tab-live" value="live" className="flex-1 px-4 py-2 flex items-center justify-center gap-2">
              <div className="relative">
                <Activity className="h-4 w-4" />
                <span className="absolute -top-1 -right-1 w-2 h-2 bg-green-500 rounded-full animate-pulse" />
              </div>
              {t("attendance_page.tabs.live")}
            </TabsTrigger>
            <TabsTrigger data-tour="attendance-tab-reports" value="reports" className="flex-1 px-4 py-2 flex items-center justify-center gap-2">
              <BarChart2 className="h-4 w-4" />
              {t("attendance_page.tabs.reports")}
            </TabsTrigger>
            <TabsTrigger data-tour="attendance-tab-absences" value="absences" className="flex-1 px-4 py-2 flex items-center justify-center gap-2">
              <CalendarOff className="h-4 w-4" />
              {t("attendance_page.tabs.absences")}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview">
            <OverviewTab
              businessId={businessId}
              records={filteredLogs}
              total={logsPage?.total ?? filteredLogs.length}
              isLoading={isLoadingLogs}
              dateRange={dateRange}
              setDateRange={setDateRange}
              employeeFilter={employeeFilter}
              setEmployeeFilter={setEmployeeFilter}
              lifecycleFilter={lifecycleFilter}
              setLifecycleFilter={setLifecycleFilter}
              statusFilter={statusFilter}
              setStatusFilter={setStatusFilter}
            />
          </TabsContent>

          <TabsContent value="live">
            <LiveTab businessId={businessId} records={filteredLogs} isLoading={isLoadingLogs} />
          </TabsContent>

          <TabsContent value="reports">
            <ReportsTab
              businessId={businessId}
              dateRange={dateRange}
              setDateRange={setDateRange}
            />
          </TabsContent>

          <TabsContent value="absences">
            <AbsenceManagementTab businessId={businessId} />
          </TabsContent>
        </Tabs>
    </div>
  );
}
