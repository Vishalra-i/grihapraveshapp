import { Stack } from "expo-router";
import { colors } from "@/lib/theme";

export default function TransfersStack() {
  return (
    <Stack screenOptions={{ headerTintColor: colors.charcoal, headerStyle: { backgroundColor: colors.ivory }, headerShadowVisible: false, contentStyle: { backgroundColor: colors.ivory } }} />
  );
}
