import { apiClient, toQuery } from "@/shared/lib/api-client";
import type { PaginatedResult, ListParams, SortParams } from "@/domains/inventory/types";
import type { AuditLog, AuditLogParams, BugReport, BugReportStatus, CompanyProfile, CreatedUser, CreatePositionInput, CreateRoleInput, CreateUserInput, Domain, Permission, Position, ReactivateUserInput, Role, UpdateCompanyProfileInput, UpdateRoleInput, UpdateUserInput, UserAccount } from "./types";

// Any logged-in user may read it (PO printing); only company_profile.update may write it.
export function getCompanyProfile() {
  return apiClient.get<CompanyProfile>("/api/v1/company-profile");
}

export function updateCompanyProfile(input: UpdateCompanyProfileInput) {
  return apiClient.put<CompanyProfile>("/api/v1/company-profile", input);
}

export function listRoles() {
  return apiClient.get<Role[]>("/api/v1/superadmin/roles");
}

export function listPermissions() {
  return apiClient.get<Permission[]>("/api/v1/superadmin/permissions");
}

// Jabatan master for the user form, one list per role.
export function listPositions() {
  return apiClient.get<Position[]>("/api/v1/superadmin/positions");
}

export function createPosition(input: CreatePositionInput) {
  return apiClient.post<Position>("/api/v1/superadmin/positions", input);
}

export function listDomains() {
  return apiClient.get<Domain[]>("/api/v1/superadmin/domains");
}

export function createRole(input: CreateRoleInput) {
  return apiClient.post<Role>("/api/v1/superadmin/roles", input);
}

export function updateRole(roleId: number, input: UpdateRoleInput) {
  return apiClient.put<Role>(`/api/v1/superadmin/roles/${roleId}`, input);
}

// Replaces the role's full permission list.
export function updateRolePermissions(roleId: number, permissionIds: number[]) {
  return apiClient.put<void>(`/api/v1/superadmin/roles/${roleId}/permissions`, { permissionIds });
}

export function deleteRole(roleId: number) {
  return apiClient.delete<void>(`/api/v1/superadmin/roles/${roleId}`);
}

// status defaults to "active" on the BE; "all" adds the soft-deleted (Terhapus) accounts.
export type UserListParams = ListParams & SortParams & {
  status?: "active" | "inactive" | "all";
  identity?: "incomplete";
};

export function listUsers(params?: UserListParams) {
  return apiClient.get<PaginatedResult<UserAccount>>(`/api/v1/superadmin/users${toQuery(params)}`);
}

export function createUser(input: CreateUserInput) {
  return apiClient.post<CreatedUser>("/api/v1/superadmin/users", input);
}

export function updateUser(id: number, input: UpdateUserInput) {
  return apiClient.put<UserAccount>(`/api/v1/superadmin/users/${id}`, input);
}

export function deleteUser(id: number) {
  return apiClient.delete<void>(`/api/v1/superadmin/users/${id}`);
}

// Pulihkan a soft-deleted user. 409 when the username/email was taken by another account; retry with new ones.
export function reactivateUser(id: number, input?: ReactivateUserInput) {
  return apiClient.post<UserAccount>(`/api/v1/superadmin/users/${id}/reactivate`, input ?? {});
}

// Multipart: description, userAgent and an optional `screenshot` file. Any logged-in user. Rate limited (429) per user.
export function createBugReport(input: { description: string; userAgent: string; screenshot?: File }) {
  const form = new FormData();
  form.append("description", input.description);
  form.append("userAgent", input.userAgent);
  if (input.screenshot) form.append("screenshot", input.screenshot);
  return apiClient.upload<BugReport>("/api/v1/bug-reports", form);
}

export function listBugReports(params?: { page?: number; pageSize?: number; status?: BugReportStatus; search?: string; sortBy?: string; sortDir?: "asc" | "desc" }) {
  return apiClient.get<PaginatedResult<BugReport>>(`/api/v1/bug-reports${toQuery(params)}`);
}

// Superadmin: change the status and/or the IT note of a report.
export function updateBugReport(id: number, input: { status?: BugReportStatus; itNote?: string }) {
  return apiClient.patch<BugReport>(`/api/v1/bug-reports/${id}`, input);
}

// The caller's own reports.
export function listMyBugReports(params?: { page?: number; pageSize?: number; search?: string; sortBy?: string; sortDir?: "asc" | "desc" }) {
  return apiClient.get<PaginatedResult<BugReport>>(`/api/v1/bug-reports/mine${toQuery(params)}`);
}

// Superadmin only.
export function listAuditLogs(params?: AuditLogParams) {
  return apiClient.get<PaginatedResult<AuditLog>>(`/api/v1/audit-logs${toQuery(params)}`);
}

export function listAuditTables() {
  return apiClient.get<string[]>("/api/v1/audit-logs/tables");
}

export interface SystemStatus {
  api: { status: "ok" };
  database: { status: "ok" | "slow" | "down"; latencyMs: number | null };
  version: { be: string | null; commit: string | null; builtAt: string | null };
  uptimeSeconds: number;
  startedAt: string;
  node: string;
  serverTime: string;
  timezone: { name: string; env: string | null };
  migration: { latest: string | null; createdAt: string | null; count: number } | null;
  storage: { uploadsBytes: number; files: number } | null;
}

// Superadmin only. An older BE answers 404.
export function getSystemStatus() {
  return apiClient.get<SystemStatus>("/api/v1/superadmin/system");
}
