import type { CurrentUser } from "./types";

// Where a signed-in user should land. Store staff never see the superadmin area and vice versa.
export function homeFor(user: CurrentUser): "/change-password" | "/stores" | "/dashboard" {
  if (user.mustChangePassword) return "/change-password";
  return user.role === "superadmin" ? "/stores" : "/dashboard";
}
