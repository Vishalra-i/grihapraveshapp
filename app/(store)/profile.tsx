import { useRouter } from "expo-router";
import { Text, StyleSheet } from "react-native";
import { useAuth } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/format";
import { colors, spacing } from "@/lib/theme";
import { Card, PrimaryButton, Row, Screen } from "@/components/ui";

export default function ProfileScreen() {
  const router = useRouter();
  const { user, store, signOut } = useAuth();

  return (
    <Screen title="Profile">
      <Card>
        <Text style={styles.name}>{user?.name}</Text>
        <Row label="Email" value={user?.email ?? ""} />
        <Row label="Role" value={user ? ROLE_LABELS[user.role] : ""} />
        <Row label="Store" value={store ? `${store.name} (${store.code})` : "—"} />
      </Card>
      <Card>
        <PrimaryButton title="Change password" variant="outline" onPress={() => router.push("/change-password")} />
        <PrimaryButton title="Sign out" variant="danger" onPress={() => void signOut()} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  name: { fontSize: 20, fontWeight: "700", color: colors.charcoal, marginBottom: spacing.xs },
});
