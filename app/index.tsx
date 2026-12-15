import { Redirect } from "expo-router";
import { useAuth } from "@/lib/auth";
import { homeFor } from "@/lib/routing";
import { Loader } from "@/components/ui";


export default function Index() {
  const { status, user } = useAuth();
  if (status === "loading") return <Loader />;
  if (status === "signedOut" || !user) return <Redirect href="/login" />;
  return <Redirect href={homeFor(user)} />;
}
