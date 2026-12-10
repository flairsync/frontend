import flairapi, { API_URL } from "@/lib/flairapi";
import { unwrapPaginated } from "../shared/api-response";
const baseUrl = `${API_URL}`;
const auditLogsUrl = `${baseUrl}/audit-logs`;
export enum AuditAction {
  CREATE = 'CREATE',
  UPDATE = 'UPDATE',
  DELETE = 'DELETE',
}

export interface AuditLog {
  id: string;
  businessId: string;
  entityType: string;
  entityId: string;
  action: AuditAction;
  // KAN-137: null for a guest-initiated action (no User id at all — see
  // flairsync-api's audit-log.entity.ts).
  changedBy: string | null;
  reason: string | null;
  changes: Record<string, { old: unknown; new: unknown }> | null;
  createdAt: string;
  // Included if the backend joins the user info
  actor?: {
    id: string;
    firstName: string;
    lastName: string;
  };
}

export interface FetchAuditLogsParams {
  businessId: string;
  entityType?: string;
  entityId?: string;
  action?: AuditAction;
  changedBy?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export const fetchAuditLogsApiCall = async (params: FetchAuditLogsParams) =>
  unwrapPaginated<AuditLog>(await flairapi.get(auditLogsUrl, { params }));
