import { Stack } from "expo-router";
import { Platform } from "react-native";
import { Guard } from "@/components/Guard";
import AdminWebLayout from "@/components/AdminWebLayout";
import { colors } from "@/lib/theme";

export default function AdminLayout() {
  if (Platform.OS === "web") return <AdminWebLayout />;

  return (
    <Guard allow={["superadmin"]}>
      <Stack
        screenOptions={{
          headerTintColor: colors.charcoal,
          headerStyle: { backgroundColor: colors.ivory },
          headerShadowVisible: false,
          headerTitleStyle: { fontWeight: "800" },
          contentStyle: { backgroundColor: colors.ivory },
        }}
      />
    </Guard>
  );
}
