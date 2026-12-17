import type { TFunction } from "i18next";
import type { AuditLog } from "./service";

// KAN-137: same status values/labels as components/staff/orders/OrderDetailsModal.tsx's
// getStatusLabel — order status diffs ("created" -> "canceled") should read the same
// anywhere they appear, not show the raw enum value.
const ORDER_STATUS_LABEL_KEYS: Record<string, string> = {
  created: "staff_orders.status_labels.pending",
  accepted: "staff_orders.status_labels.accepted",
  preparing: "staff_orders.status_labels.preparing",
  ready: "staff_orders.status_labels.ready",
  served: "staff_orders.status_labels.served",
  completed: "staff_orders.status_labels.completed",
  rejected: "staff_orders.status_labels.rejected",
  canceled: "staff_orders.status_labels.canceled",
};

// Fields the owner already sees a translated label for elsewhere (mostly Settings) —
// used instead of the raw camelCase column name whenever one shows up in a diff.
const FIELD_LABEL_KEYS: Record<string, string> = {
  autoNoShow: "audit_logs_page.fields.auto_no_show",
  allowOrders: "audit_logs_page.fields.allow_orders",
  receiptSecondaryLanguage: "audit_logs_page.fields.receipt_secondary_language",
  receiptLanguage: "audit_logs_page.fields.receipt_language",
  taxIdNumber: "audit_logs_page.fields.tax_id_number",
  itemId: "audit_logs_page.fields.item_id",
  status: "audit_logs_page.fields.status",
  countryId: "audit_logs_page.fields.country_id",
  maxOrderDistanceMeters: "audit_logs_page.fields.max_order_distance_meters",
};

export const formatFieldName = (field: string, t?: TFunction): string => {
  const fallback = field
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, (s) => s.toUpperCase())
    .trim();
  const key = FIELD_LABEL_KEYS[field];
  return key && t ? t(key, { defaultValue: fallback }) : fallback;
};

// A handful of fields carry a value that's only ever meaningful as a one-line summary,
// never as a literal before/after pair — e.g. Business Data Export's "export" field is
// always a `{ status, url, requestedAt, ... }` object on CREATE, which used to render as
// the literal string "[object Object]" (KAN-137). Checked before the generic
// object/enum handling below.
const FIELD_SUMMARY_KEYS: Record<string, string> = {
  export: "audit_logs_page.values.export_summary",
};

// Fields whose stored value is a 2-letter language code (Business.receiptLanguage/
// receiptSecondaryLanguage, see src/business/receipt-language.ts on the backend) —
// shown as a language name ("Spanish"), not the bare code, the same way countryId
// resolves to a country name above.
const LANGUAGE_CODE_FIELDS = new Set(["receiptLanguage", "receiptSecondaryLanguage"]);

// Decimal TypeORM columns (e.g. Business.maxOrderDistanceMeters) round-trip through
// Postgres as strings ("500.00"), while the DTO value that produced the "new" side of
// the same diff is a plain JS number (500) — same value, two JS types, so the raw diff
// shows a change that didn't happen. Numbers and numeric-looking strings are normalized
// through the same `Number(...)` so both sides of a diff render identically regardless
// of which type the underlying column/DTO happened to carry.
const NUMERIC_STRING = /^-?\d+(\.\d+)?$/;
const formatNumeric = (n: number): string => String(n);

export const renderAuditValue = (
  val: unknown,
  field?: string,
  t?: TFunction,
  countryNameById?: Record<number, string>,
): string => {
  if (
    field &&
    FIELD_SUMMARY_KEYS[field] &&
    typeof val === "object" &&
    val !== null
  ) {
    return t ? t(FIELD_SUMMARY_KEYS[field]) : "Export";
  }
  if (
    field === "status" &&
    typeof val === "string" &&
    ORDER_STATUS_LABEL_KEYS[val]
  ) {
    return t ? t(ORDER_STATUS_LABEL_KEYS[val]) : val;
  }
  if (
    field === "countryId" &&
    countryNameById &&
    (typeof val === "number" || typeof val === "string") &&
    NUMERIC_STRING.test(String(val))
  ) {
    const name = countryNameById[Number(val)];
    if (name) return name;
  }
  if (field && LANGUAGE_CODE_FIELDS.has(field) && typeof val === "string" && val) {
    const key = `audit_logs_page.values.languages.${val.toLowerCase()}`;
    const name = t ? t(key, { defaultValue: "" }) : "";
    if (name) return name;
  }
  if (val === null || val === undefined) {
    return t ? t("audit_logs_page.values.empty") : "—";
  }
  if (typeof val === "boolean") {
    return val
      ? t
        ? t("audit_logs_page.values.yes")
        : "Yes"
      : t
        ? t("audit_logs_page.values.no")
        : "No";
  }
  if (typeof val === "number") return formatNumeric(val);
  if (typeof val === "string") {
    if (val === "") return '""';
    if (NUMERIC_STRING.test(val)) return formatNumeric(Number(val));
    return val;
  }
  if (typeof val === "object") {
    const obj = val as Record<string, unknown>;
    if (obj.type === "Point" && Array.isArray(obj.coordinates)) {
      const [lng, lat] = obj.coordinates as number[];
      return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
    }
    return JSON.stringify(val);
  }
  return String(val);
};

// Follow-up (2026-12-15): a stored "old" and "new" can be the same value under two
// different JS types (e.g. maxOrderDistanceMeters stored as "500.00", the DTO's "new"
// side as the plain number 500) — renderAuditValue already normalizes each side for
// display, but the history drawer used to list the row anyway, showing "500 → 500".
// Compare the normalized (rendered) strings, not the raw values, and drop any row
// where they're equal.
export function getVisibleChangeEntries(
  changes: AuditLog["changes"],
  t?: TFunction,
  countryNameById?: Record<number, string>,
): [string, { old: unknown; new: unknown }][] {
  if (!changes) return [];
  return Object.entries(changes).filter(([field, { old: oldVal, new: newVal }]) => {
    return (
      renderAuditValue(oldVal, field, t, countryNameById) !==
      renderAuditValue(newVal, field, t, countryNameById)
    );
  });
}

// KAN-137: Changed By used to fall back to a raw user id (log.changedBy.slice(0, 8))
// whenever `actor` wasn't resolved — which, after fixing audit-log.service.ts's join on
// the backend, now only happens for a genuinely absent actor (a guest action, changedBy
// null) or a resolvable-looking id the join still couldn't match (e.g. a deleted user).
// Those two cases get their own readable labels instead of ever showing the id.
export function formatChangedBy(
  log: { changedBy: string | null; actor?: { firstName: string; lastName: string } },
  t: TFunction,
): string {
  if (log.actor) return `${log.actor.firstName} ${log.actor.lastName}`.trim();
  if (log.changedBy === null) return t("audit_logs_page.values.changed_by_guest");
  return t("audit_logs_page.values.changed_by_unknown");
}
