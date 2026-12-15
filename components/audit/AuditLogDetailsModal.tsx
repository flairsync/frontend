import React from "react";
import { useTranslation } from "react-i18next";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, User, Clock, FileText, Tag } from "lucide-react";
import { AuditAction, AuditLog } from "@/features/audit/service";
import { formatFieldName, renderAuditValue, formatChangedBy } from "@/features/audit/formatters";
import { usePlatformCountries } from "@/features/shared/usePlatformCountries";
import { format, formatDistanceToNow } from "date-fns";

const ACTION_STYLES: Record<AuditAction, { labelKey: string; color: string }> = {
    [AuditAction.CREATE]: { labelKey: "audit_logs_page.details_modal.action_labels.create", color: "bg-green-100 text-green-800 border-green-200" },
    [AuditAction.UPDATE]: { labelKey: "audit_logs_page.details_modal.action_labels.update", color: "bg-blue-100 text-blue-800 border-blue-200" },
    [AuditAction.DELETE]: { labelKey: "audit_logs_page.details_modal.action_labels.delete", color: "bg-red-100 text-red-800 border-red-200" },
};

interface AuditLogDetailsModalProps {
    log: AuditLog | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

export const AuditLogDetailsModal: React.FC<AuditLogDetailsModalProps> = ({ log, open, onOpenChange }) => {
    const { t } = useTranslation("management");
    // includeAll: a historical diff can reference a country that's since gone INACTIVE
    // or COMING_SOON, which the default (active-only) list wouldn't contain.
    const { platformCountries } = usePlatformCountries({ includeAll: true });
    const countryNameById = React.useMemo(
        () => Object.fromEntries((platformCountries ?? []).map((c) => [c.id, c.name])),
        [platformCountries],
    );
    if (!log) return null;

    const style = ACTION_STYLES[log.action];
    const actionLabel = style ? t(style.labelKey) : log.action;
    const actionColor = style?.color ?? "bg-gray-100 text-gray-800 border-gray-200";
    // A diff entry whose old/new values render identically once normalized (e.g.
    // "500 → 500" for a decimal column that round-trips through Postgres as a string
    // on one side and a plain number on the other, see formatters.ts's NUMERIC_STRING
    // handling) is a spurious no-op from the storage layer, not a real change — hide
    // it instead of showing the owner a "change" where nothing actually changed.
    const changeEntries = (log.changes ? Object.entries(log.changes) : []).filter(
        ([field, { old: oldVal, new: newVal }]) =>
            renderAuditValue(oldVal, field, t, countryNameById) !==
            renderAuditValue(newVal, field, t, countryNameById),
    );
    const actorName = log.actor ? `${log.actor.firstName} ${log.actor.lastName}`.trim() : null;
    const entityTypeLabel = t(`audit_logs_page.entity_types.${log.entityType}`, {
        defaultValue: log.entityType.replace(/_/g, " "),
    });

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Badge variant="outline" className={actionColor}>
                            {actionLabel}
                        </Badge>
                        <span className="capitalize font-normal text-muted-foreground text-sm">
                            {entityTypeLabel}
                        </span>
                    </DialogTitle>
                    <DialogDescription className="sr-only">
                        {t("audit_logs_page.details_modal.sr_description")}
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-4">
                    {/* Who / When / Entity */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                        <div className="flex items-start gap-2">
                            <User className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                            <div>
                                <p className="text-xs text-muted-foreground">{t("audit_logs_page.details_modal.who")}</p>
                                <p className="font-medium">
                                    {actorName || formatChangedBy(log, t)}
                                </p>
                            </div>
                        </div>
                        <div className="flex items-start gap-2">
                            <Clock className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                            <div>
                                <p className="text-xs text-muted-foreground">{t("audit_logs_page.details_modal.when")}</p>
                                <p className="font-medium">{format(new Date(log.createdAt), "PPpp")}</p>
                                <p className="text-xs text-muted-foreground">
                                    {formatDistanceToNow(new Date(log.createdAt), { addSuffix: true })}
                                </p>
                            </div>
                        </div>
                        <div className="flex items-start gap-2">
                            <Tag className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                            <div>
                                <p className="text-xs text-muted-foreground">{t("audit_logs_page.details_modal.entity_id")}</p>
                                <p className="font-mono text-xs break-all">{log.entityId}</p>
                            </div>
                        </div>
                        {log.reason && (
                            <div className="flex items-start gap-2">
                                <FileText className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                                <div>
                                    <p className="text-xs text-muted-foreground">{t("audit_logs_page.details_modal.reason")}</p>
                                    <p className="italic">"{log.reason}"</p>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Full before/after diff */}
                    <div className="border-t pt-3">
                        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
                            {log.action === AuditAction.CREATE
                                ? t("audit_logs_page.details_modal.created_with")
                                : t("audit_logs_page.details_modal.what_changed")}
                        </p>
                        {changeEntries.length === 0 ? (
                            <p className="text-sm text-muted-foreground">{t("audit_logs_page.details_modal.no_changes")}</p>
                        ) : (
                            <div className="space-y-2.5">
                                {changeEntries.map(([field, { old: oldVal, new: newVal }]) => (
                                    <div key={field} className="text-xs">
                                        <span className="text-muted-foreground font-medium font-mono text-[10px] uppercase tracking-wide">
                                            {formatFieldName(field, t)}
                                        </span>
                                        <div className="flex items-start gap-1.5 mt-0.5 flex-wrap">
                                            <span className="bg-red-50 text-red-700 px-1.5 py-0.5 rounded font-mono text-[11px] break-all">
                                                {renderAuditValue(oldVal, field, t, countryNameById)}
                                            </span>
                                            <ArrowRight className="h-3 w-3 text-muted-foreground shrink-0 mt-0.5" />
                                            <span className="bg-green-50 text-green-700 px-1.5 py-0.5 rounded font-mono text-[11px] break-all">
                                                {renderAuditValue(newVal, field, t, countryNameById)}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
};
