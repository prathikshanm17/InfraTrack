import type { UserRole } from "@/types/domain";

export function getSafeRedirectPath(
  rawRedirect?: string | null,
  fallback = "/"
): string {
  if (!rawRedirect) return fallback;
  const trimmed = rawRedirect.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) {
    return fallback;
  }
  return trimmed;
}

export function getRoleHomePath(role: UserRole, isSuperAdmin = false): string {
  switch (role) {
    case "admin":
      return isSuperAdmin ? "/super-admin" : "/admin";
    case "worker":
      return "/worker";
    case "citizen":
    default:
      return "/citizen";
  }
}
