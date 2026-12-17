import { apiClient, refreshSessionData, setAccessToken } from "@/shared/lib/api-client";
import { landingPath } from "./nav";
import type { AuthUser, LoginResult } from "./types";

export async function login(email: string, password: string): Promise<AuthUser> {
  const result = await apiClient.post<LoginResult>("/api/v1/auth/login", { email, password });
  setAccessToken(result.accessToken);
  return result.user;
}

// Shares the in-flight refresh with api-client, so a page load and a 401 retry never rotate the token twice.
export async function refreshSession(): Promise<AuthUser> {
  const result = await refreshSessionData<LoginResult>();
  if (!result) throw new Error("Session expired");
  return result.user;
}

export async function logout(): Promise<void> {
  try {
    await apiClient.post("/api/v1/auth/logout");
  } finally {
    setAccessToken(null);
  }
}

// Where the user lands (see landingPath); kept as the name login, sidebar and AccessDenied already use.
export const dashboardPathFor = landingPath;

// Only same-site dashboard paths are accepted from ?next=, so it cannot redirect elsewhere.
export function safeNextPath(next: string | null): string | null {
  return next && /^\/dashboard(\/|$)/.test(next) && !next.includes("//") ? next : null;
}
