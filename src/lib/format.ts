import type { Role } from "./types";

export const ROLE_LABELS: Record<Role, string> = {
  superadmin: "Super Admin",
  storeManager: "Store Manager",
  associate: "Associate",
};

export function formatDate(value: string | null | undefined): string {
  if (!value) return "Never";
  return new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "Never";
  return new Date(value).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}
