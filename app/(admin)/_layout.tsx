import { Stack } from "expo-router";
import { Guard } from "@/components/Guard";
import { colors } from "@/lib/theme";

export default function AdminLayout() {
  return (
    <Guard allow={["superadmin"]}>
      <Stack
        screenOptions={{
          headerTintColor: colors.charcoal,
          headerStyle: { backgroundColor: colors.ivory },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.ivory },
        }}
      />
    </Guard>
  );
}
