import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { History, ChevronLeft, ChevronRight, ArrowRight } from "lucide-react";
import { useAuditLogs } from "@/features/audit/useAuditLogs";
import { usePublicProfile } from "@/features/profile/usePublicProfile";
import { usePlatformCountries } from "@/features/shared/usePlatformCountries";
import { AuditAction } from "@/features/audit/service";
import { formatFieldName, renderAuditValue, getVisibleChangeEntries } from "@/features/audit/formatters";
import { format, formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/utils";

interface AuditLogHistoryDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entityType: string;
  entityId: string;
  businessId: string;
  entityLabel?: string;
}

const ACTION_STYLES: Record<AuditAction, { label: string; color: string }> = {
  [AuditAction.CREATE]: { label: "Created", color: "bg-green-100 text-green-800 border-green-200" },
  [AuditAction.UPDATE]: { label: "Updated", color: "bg-blue-100 text-blue-800 border-blue-200" },
  [AuditAction.DELETE]: { label: "Deleted", color: "bg-red-100 text-red-800 border-red-200" },
};

const UserName: React.FC<{ userId: string | null }> = ({ userId }) => {
  const { publicUserDispalyName } = usePublicProfile(userId ?? undefined);
  if (!userId) return <span className="text-foreground font-medium">Guest</span>;
  return (
    <span className="text-foreground font-medium">
      {publicUserDispalyName ?? "Unknown user"}
    </span>
  );
};

const ChangeDetails: React.FC<{
  entries: [string, { old: unknown; new: unknown }][];
  t: TFunction;
  countryNameById: Record<number, string>;
}> = ({ entries, t, countryNameById }) => {
  if (entries.length === 0) return null;

  return (
    <div className="mt-2 space-y-1.5 border-t pt-2">
      {entries.map(([field, { old: oldVal, new: newVal }]) => (
        <div key={field} className="text-xs">
          <span className="text-muted-foreground font-medium font-mono text-[10px] uppercase tracking-wide">
            {formatFieldName(field, t)}
          </span>
          <div className="flex items-start gap-1.5 mt-0.5 flex-wrap">
            <span className="bg-red-50 text-red-700 px-1.5 py-0.5 rounded font-mono text-[11px] max-w-[45%] break-all">
              {renderAuditValue(oldVal, field, t, countryNameById)}
            </span>
            <ArrowRight className="h-3 w-3 text-muted-foreground shrink-0 mt-0.5" />
            <span className="bg-green-50 text-green-700 px-1.5 py-0.5 rounded font-mono text-[11px] max-w-[45%] break-all">
              {renderAuditValue(newVal, field, t, countryNameById)}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
};

export const AuditLogHistoryDrawer: React.FC<AuditLogHistoryDrawerProps> = ({
  open,
  onOpenChange,
  entityType,
  entityId,
  businessId,
  entityLabel,
}) => {
  const [page, setPage] = useState(1);
  const { t } = useTranslation("management");
  // includeAll: a historical diff can reference a country that's since gone INACTIVE
  // or COMING_SOON, which the default (active-only) list wouldn't contain.
  const { platformCountries } = usePlatformCountries({ includeAll: true });
  const countryNameById = React.useMemo(
    () => Object.fromEntries((platformCountries ?? []).map((c) => [c.id, c.name])),
    [platformCountries],
  );

  const { data, isFetching } = useAuditLogs({
    businessId,
    entityType,
    entityId,
    page,
    limit: 20,
  });

  // Follow-up (2026-12-15): an UPDATE log whose only stored changes turn out to be the
  // same value under two JS types (e.g. "500.00" vs 500) has nothing real to show once
  // those rows are filtered out below — list it as if nothing changed, not as an
  // "Updated" entry with an empty change list.
  const logs = (data?.data ?? [])
    .map((log) => ({
      log,
      visibleChanges: getVisibleChangeEntries(log.changes, t, countryNameById),
    }))
    .filter(({ log, visibleChanges }) => {
      const hadChanges = !!log.changes && Object.keys(log.changes).length > 0;
      if (log.action !== AuditAction.UPDATE || !hadChanges) return true;
      return visibleChanges.length > 0;
    });
  const totalPages = data?.pages ?? 1;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-md overflow-y-auto">
        <SheetHeader className="pb-4 border-b">
          <SheetTitle className="flex items-center gap-2">
            <History className="w-5 h-5" />
            Modification History{entityLabel ? ` — ${entityLabel}` : ""}
          </SheetTitle>
        </SheetHeader>

        <div className="mt-4 space-y-3">
          {isFetching ? (
            <div className="py-10 text-center text-muted-foreground animate-pulse">
              Loading history…
            </div>
          ) : logs.length === 0 ? (
            <div className="py-10 text-center text-muted-foreground">
              No history recorded yet.
            </div>
          ) : (
            logs.map(({ log, visibleChanges }) => {
              const style = ACTION_STYLES[log.action] ?? {
                label: log.action,
                color: "bg-gray-100 text-gray-800 border-gray-200",
              };

              return (
                <div
                  key={log.id}
                  className="flex flex-col gap-1.5 p-3 rounded-lg border bg-card"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge
                      variant="outline"
                      className={cn("text-[11px] font-medium border", style.color)}
                    >
                      {style.label}
                    </Badge>
                    <span
                      className="text-xs text-muted-foreground shrink-0"
                      title={format(new Date(log.createdAt), "PPpp")}
                    >
                      {formatDistanceToNow(new Date(log.createdAt), {
                        addSuffix: true,
                      })}
                    </span>
                  </div>

                  <p className="text-xs text-muted-foreground">
                    by <UserName userId={log.changedBy} />
                  </p>

                  <ChangeDetails
                    entries={visibleChanges}
                    t={t}
                    countryNameById={countryNameById}
                  />

                  {log.reason && (
                    <p className="text-xs text-muted-foreground italic border-t pt-1.5 mt-0.5">
                      "{log.reason}"
                    </p>
                  )}
                </div>
              );
            })
          )}
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-3 mt-4 pt-4 border-t">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1 || isFetching}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-sm text-muted-foreground">
              {page} / {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages || isFetching}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
};
