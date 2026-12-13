import type { ReactNode } from "react";
import { Redirect } from "expo-router";
import { useAuth } from "@/lib/auth";
import { homeFor } from "@/lib/routing";
import type { Role } from "@/lib/types";
import { Loader } from "./ui";

// Wraps a route group. Signed-out users go to login, users who must change their password go there first,
// and users outside the allowed roles are sent to their own area.
export function Guard({ allow, children }: { allow: Role[]; children: ReactNode }) {
  const { status, user } = useAuth();
  if (status === "loading") return <Loader />;
  if (status === "signedOut" || !user) return <Redirect href="/login" />;
  if (user.mustChangePassword) return <Redirect href="/change-password" />;
  if (!allow.includes(user.role)) return <Redirect href={homeFor(user)} />;
  return <>{children}</>;
}
