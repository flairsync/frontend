import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Trash2, UserPlus, Edit, Plus, EditIcon, CalendarPlus, AlertCircle, Check, X, KeyRound } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Input } from "@/components/ui/input";
import { usePageContext } from "vike-react/usePageContext";
import { useBusinessEmployees } from "@/features/business/employment/useBusinessEmployees";
import { useBusinessEmployeeOps } from "@/features/business/employment/useBusinessEmployeeOps";
import { useMyBusiness } from "@/features/business/useMyBusiness";
import { toIsoCurrencyCode } from "@/utils/currency";
import { formatCurrency } from "@/lib/formatCurrency";
import { Badge } from "@/components/ui/badge";
import { BusinessEmployee } from "@/models/business/BusinessEmployee";
import { EditStaffRolesModal } from "@/components/management/staff/EditStaffRolesModal";
import { useBusinessRoles } from "@/features/business/roles/useBusinessRoles";
import { IndividualScheduleModal } from '@/components/management/schedule/IndividualScheduleModal';
import { EditStaffSettingsModal } from "@/components/management/staff/EditStaffSettingsModal";
import SetPinModal from "@/components/management/staff/SetPinModal";
import { ConfirmationPopup } from "@/components/shared/ConfirmationPopup";
import { TableEmptyState } from "@/components/shared/EmptyState";
import { emitAction } from "@/features/navigation/actionBus";
import ResponsiveList from "@/components/management/simple/ResponsiveList";

interface EditableHourlyRateProps {
  employeeId: string;
  initialRate: number;
  onSave: (rate: number) => void;
  isUpdating?: boolean;
  currency?: string;
  name?: string;
}

const EditableHourlyRate = ({
  employeeId,
  initialRate,
  onSave,
  isUpdating,
  currency = "EUR",
  name,
}: EditableHourlyRateProps) => {
  const { t, i18n } = useTranslation("management");
  const [isEditing, setIsEditing] = useState(false);
  const [rate, setRate] = useState(initialRate.toString());

  const handleSave = () => {
    const numRate = parseFloat(rate);
    if (!isNaN(numRate)) {
      onSave(numRate);
      setIsEditing(false);
    }
  };

  const handleCancel = () => {
    setRate(initialRate.toString());
    setIsEditing(false);
  };

  if (isEditing) {
    return (
      <div className="flex items-center gap-1">
        <Input
          type="number"
          value={rate}
          onChange={(e) => setRate(e.target.value)}
          className="w-20 h-8 p-1"
          autoFocus
          onKeyDown={(e) => {
            if (e.key === "Enter") handleSave();
            if (e.key === "Escape") handleCancel();
          }}
        />
        <Button size="icon" variant="ghost" className="h-8 w-8 text-green-600" onClick={handleSave} disabled={isUpdating}>
          <Check className="h-4 w-4" />
        </Button>
        <Button size="icon" variant="ghost" className="h-8 w-8 text-red-600" onClick={handleCancel} disabled={isUpdating}>
          <X className="h-4 w-4" />
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 group">
      <span
        className="cursor-pointer hover:underline decoration-dotted"
        onClick={() => setIsEditing(true)}
      >
        {formatCurrency(initialRate || 0, currency, i18n.language)}
      </span>
      {(!initialRate || initialRate === 0) && (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <AlertCircle className="h-4 w-4 text-amber-500 cursor-help" />
            </TooltipTrigger>
            <TooltipContent>
              <p>{t("staff_section.no_hourly_rate")}</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      )}
      <Button
        size="icon"
        variant="ghost"
        className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
        onClick={() => setIsEditing(true)}
        aria-label={t("staff_section.edit_hourly_rate_aria", { name: name ?? t("staff_section.staff_fallback") })}
      >
        <EditIcon className="h-3 w-3" />
      </Button>
    </div>
  );
};

const StaffSection = () => {
  const { t } = useTranslation("management");
  // Add Staff Modal State
  const {
    routeParams
  } = usePageContext();
  const {
    currentPage,
    employees,
    isPending,
    totalPages,
    setPage
  } = useBusinessEmployees(routeParams.id);

  // P1-18 (QA round 4, 2026-11-19): the owner's own Employment row is now included in
  // `employees` (see employments.service.ts), so the list is never truly empty anymore —
  // the "invite your first teammate" prompt needs its own "no one but the owner yet"
  // condition instead of relying on employees.length === 0.
  const otherStaffCount = employees?.filter((m: any) => m.type !== 'OWNER').length ?? 0;

  const {
    businessRoles,
    loadingBusinessRoles,
    createNewRole,
    creatingNewRole,
    updateEmployeeRoles
  } = useBusinessRoles(routeParams.id);

  const {
    resyncInvitations,
    updateHourlyRate,
    updatingHourlyRate,
    updateEmployeeSettings,
    terminateEmployee,
    terminatingEmployee,
  } = useBusinessEmployeeOps(routeParams.id);

  const { myBusinessFullDetails } = useMyBusiness(routeParams.id);
  const currency = toIsoCurrencyCode(myBusinessFullDetails?.currency);

  const [selectedStaff, setSelectedStaff] = useState<BusinessEmployee | null>(null);
  const [editingSettingsStaff, setEditingSettingsStaff] = useState<BusinessEmployee | null>(null);
  const [pinStaff, setPinStaff] = useState<BusinessEmployee | null>(null);
  const [removingStaff, setRemovingStaff] = useState<BusinessEmployee | null>(null);

  // Individual Schedule State
  const [scheduleStaffId, setScheduleStaffId] = useState<string | null>(null);
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);


  // Shared by the table row and the phone card below — one definition, so the
  // two layouts can't drift apart as these buttons change.
  const renderStaffActions = (member: any) => {
    const memberName = member.professionalProfile?.displayName ?? t("staff_section.staff_fallback");
    return (
    <div className="flex flex-wrap gap-2">
      {member.type !== 'OWNER' && (
        <>
          <Button
            size="sm"
            variant="outline"
            title={t("staff_section.schedule_shift")}
            aria-label={t("staff_section.schedule_shift_aria", { name: memberName })}
            onClick={() => {
              setScheduleStaffId(member.id);
              setIsScheduleModalOpen(true);
            }}
          >
            <CalendarPlus className="h-4 w-4" />
          </Button>
          <Button
            size="sm"
            variant="outline"
            title={t("staff_section.edit_staff_settings")}
            aria-label={t("staff_section.edit_staff_settings_aria", { name: memberName })}
            onClick={() => setEditingSettingsStaff(member)}
          >
            <Edit className="h-4 w-4" />
          </Button>
          {member.status === 'ACTIVE' && (
            <Button
              size="sm"
              variant="outline"
              title={t("staff_section.set_pos_pin")}
              aria-label={t("staff_section.set_pos_pin_aria", { name: memberName })}
              onClick={() => setPinStaff(member)}
            >
              <KeyRound className="h-4 w-4" />
            </Button>
          )}
          <Button
            size="sm"
            variant="destructive"
            title={t("staff_section.remove_staff_title_short")}
            aria-label={t("staff_section.remove_staff_aria", { name: memberName })}
            disabled={terminatingEmployee}
            onClick={() => setRemovingStaff(member)}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </>
      )}
    </div>
    );
  };

  return (
    <div>

      {selectedStaff && (
        <EditStaffRolesModal
          onSave={(roles => {
            updateEmployeeRoles({
              roles: roles,
              employmentId: selectedStaff.id
            })
          })}
          roles={businessRoles}
          staff={selectedStaff}
          open={Boolean(selectedStaff)}
          onOpenChange={open => !open && setSelectedStaff(null)}
        />
      )}

      {editingSettingsStaff && (
        <EditStaffSettingsModal
          staff={editingSettingsStaff}
          open={Boolean(editingSettingsStaff)}
          onOpenChange={open => !open && setEditingSettingsStaff(null)}
          onSave={(settings) => {
             updateEmployeeSettings({
                 employeeId: editingSettingsStaff.id,
                 settings: settings
             })
          }}
        />
      )}

      {isScheduleModalOpen && (
        <IndividualScheduleModal
          open={isScheduleModalOpen}
          onOpenChange={setIsScheduleModalOpen}
          defaultEmploymentId={scheduleStaffId}
        />
      )}

      {pinStaff && (
        <SetPinModal
          open={Boolean(pinStaff)}
          businessId={routeParams.id}
          employee={{
            id: pinStaff.id,
            name: pinStaff.professionalProfile?.displayName ?? t("staff_section.staff_fallback"),
          }}
          onClose={() => setPinStaff(null)}
        />
      )}

      <ConfirmationPopup
        isOpen={Boolean(removingStaff)}
        onCancel={() => setRemovingStaff(null)}
        onConfirm={() => {
          if (removingStaff) terminateEmployee(removingStaff.id);
          setRemovingStaff(null);
        }}
        variant="danger"
        title={t("staff_section.remove_staff_title")}
        description={t("staff_section.remove_staff_description", { name: removingStaff?.professionalProfile?.displayName ?? t("staff_section.this_staff_member") })}
        confirmLabel={t("staff_section.remove")}
      />

      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2">
          <CardTitle>{t("staff_section.all_staff")}</CardTitle>

          <div className="flex gap-2">
            <div className="flex justify-end">
              <Button
                title={t("staff_section.resync_invitations_hint")}
                onClick={() => {
                  resyncInvitations();
                }}
              >{t("staff_section.resync_invitations")}</Button>
            </div>
          </div>

        </CardHeader>
        <CardContent>
          <ResponsiveList
            items={employees}
            loading={isPending}
            keyFor={(m: any) => m.id}
            empty={
              // Same words as the table's empty state, without the colSpan.
              <div className="rounded-xl border border-dashed p-6 text-center">
                <p className="text-sm font-medium">{t("simple_mode.empty.team.title")}</p>
                <p className="mt-1 text-xs text-muted-foreground">{t("simple_mode.empty.team.description")}</p>
                <Button className="mt-3 gap-2" onClick={() => setTimeout(() => emitAction({ tab: "invitations", action: "invite" }), 0)}>
                  <UserPlus className="h-4 w-4" />
                  {t("simple_mode.actions.staff.invite")}
                </Button>
              </div>
            }
            renderCard={(member: any) => (
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <span className="font-medium">{member.professionalProfile?.displayName}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {member.status === 'ACTIVE' ? t("staff_section.status_active") : member.status}
                  </span>
                </div>
                {member.professionalProfile?.workEmail && (
                  <p className="truncate text-xs text-muted-foreground">
                    {member.professionalProfile.workEmail}
                  </p>
                )}
                <div>
                  {member.type === 'OWNER' ? (
                    <Badge variant="default" className="bg-indigo-600 hover:bg-indigo-700">
                      {t("staff_section.business_owner")}
                    </Badge>
                  ) : (
                    <StaffRolesCell roles={member.roles} name={member.professionalProfile?.displayName} onEdit={() => setSelectedStaff(member)} />
                  )}
                </div>
                {renderStaffActions(member)}
              </div>
            )}
          >
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("staff_section.col_name")}</TableHead>
                <TableHead>{t("staff_section.col_email")}</TableHead>
                <TableHead>{t("staff_section.col_roles")}</TableHead>
                <TableHead>{t("staff_section.col_hourly_rate")}</TableHead>
                <TableHead>{t("staff_section.col_status")}</TableHead>
                <TableHead>{t("staff_section.col_actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!isPending && (employees?.length ?? 0) === 0 && (
                // Was an empty table with headers and nothing under them — the
                // first thing a brand-new business sees on this page.
                <TableEmptyState
                  colSpan={6}
                  title={t("simple_mode.empty.team.title")}
                  description={t("simple_mode.empty.team.description")}
                  action={{
                    label: t("simple_mode.actions.staff.invite"),
                    icon: UserPlus,
                    // P1-18 (QA round 4, 2026-11-19): switch tabs AND open the invite dialog
                    // directly, same pattern as SimpleActionBar.tsx — deferred so the
                    // Invitations tab (and its deep-link listener) has mounted first.
                    onClick: () => setTimeout(() => emitAction({ tab: "invitations", action: "invite" }), 0),
                  }}
                />
              )}
              {employees?.map((member) => (
                <TableRow key={member.id}>
                  <TableCell>{member.professionalProfile?.displayName}</TableCell>
                  <TableCell>{member.professionalProfile?.workEmail}</TableCell>
                  <TableCell>
                    {member.type === 'OWNER' ? (
                      <Badge variant="default" className="bg-indigo-600 hover:bg-indigo-700">{t("staff_section.business_owner")}</Badge>
                    ) : (
                      <StaffRolesCell
                        roles={member.roles}
                        name={member.professionalProfile?.displayName}
                        onEdit={() => {
                          setSelectedStaff(member)
                        }}
                      />
                    )}
                  </TableCell>
                  <TableCell>
                    <EditableHourlyRate
                      employeeId={member.id}
                      initialRate={member.hourlyRate}
                      onSave={(rate) => updateHourlyRate({ employeeId: member.id, hourlyRate: rate })}
                      isUpdating={updatingHourlyRate}
                      currency={currency}
                      name={member.professionalProfile?.displayName}
                    />
                  </TableCell>
                  <TableCell>
                    {member.status === 'ACTIVE' ? t("staff_section.status_active") : member.status}
                  </TableCell>

                  <TableCell>{renderStaffActions(member)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          </ResponsiveList>
          {!isPending && otherStaffCount === 0 && (employees?.length ?? 0) > 0 && (
            <div className="mt-3 rounded-xl border border-dashed p-6 text-center">
              {/* P1-9 (QA round 6, 2026-11-20): this banner shows alongside the owner's own
                  row, not instead of an empty list — "No one on the team yet" read as if the
                  page were broken when it wasn't. owner_only_title is the same prompt for the
                  accurate situation: the owner exists, no one else has been invited yet. */}
              <p className="text-sm font-medium">{t("simple_mode.empty.team.owner_only_title")}</p>
              <p className="mt-1 text-xs text-muted-foreground">{t("simple_mode.empty.team.description")}</p>
              <Button className="mt-3 gap-2" onClick={() => setTimeout(() => emitAction({ tab: "invitations", action: "invite" }), 0)}>
                <UserPlus className="h-4 w-4" />
                {t("simple_mode.actions.staff.invite")}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>


    </div>
  )
}

export default StaffSection



type Props = {
  roles: { role: { id: string; name: string } }[];
  onEdit: () => void;
  name?: string;
};

export function StaffRolesCell({ roles, onEdit, name }: Props) {
  const { t } = useTranslation("management");
  const visibleRoles = roles.slice(0, 2);
  const hiddenCount = roles.length - visibleRoles.length;

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <Button
        size="icon"
        variant="ghost"
        className="ml-1"
        onClick={onEdit}
        aria-label={t("staff_section.edit_roles_aria", { name: name ?? t("staff_section.staff_fallback") })}
      >
        <EditIcon className="h-4 w-4" />
      </Button>
      {
        roles.length == 0 && <Badge key={"no_roles_chip"} variant="secondary">
          {t("staff_section.no_roles_yet")}
        </Badge>
      }
      {visibleRoles.map(r => (
        <Badge key={r.role.id} variant="secondary">
          {r.role.name}
        </Badge>
      ))}

      {hiddenCount > 0 && (
        <Badge variant="outline">+{hiddenCount}</Badge>
      )}


    </div>
  );
}

