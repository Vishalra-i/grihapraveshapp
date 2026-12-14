import { useCallback, useEffect, useState } from "react";
import { Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { Stack, useRouter } from "expo-router";
import { useAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import type { Store } from "@/lib/types";
import { colors, spacing } from "@/lib/theme";
import { Badge, Card, Notice, PrimaryButton, Screen } from "@/components/ui";

export default function StoresScreen() {
  const router = useRouter();
  const { token, signOut } = useAuth();
  const [stores, setStores] = useState<Store[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const result = await api<{ stores: Store[] }>("/api/stores", { token });
      setStores(result.stores);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const active = stores.filter((s) => s.status === "active").length;
  const go = (path: "/items" | "/categories" | "/approvals" | "/overview" | "/sale-approvals") => router.push(path);

  return (
    <Screen
      title="Griha Pravesh stores"
      subtitle={`${stores.length} stores · ${active} active`}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => { setLoading(true); void load(); }} tintColor={colors.charcoal} />}
    >
      <Stack.Screen
        options={{
          title: "All stores",
          headerRight: () => (
            <Pressable onPress={() => void signOut()} accessibilityRole="button" hitSlop={8}>
              <Text style={{ color: colors.danger, fontWeight: "600" }}>Sign out</Text>
            </Pressable>
          ),
        }}
      />
      <View style={styles.navRow}>
        <NavButton label="Items" onPress={() => go("/items")} />
        <NavButton label="Categories" onPress={() => go("/categories")} />
        <NavButton label="Transfers" onPress={() => go("/approvals")} />
      </View>
      <View style={styles.navRow}>
        <NavButton label="Overview" onPress={() => go("/overview")} />
        <NavButton label="Sale requests" onPress={() => go("/sale-approvals")} />
      </View>
      <PrimaryButton title="Add a new store" onPress={() => router.push("/stores/new")} />
      {error ? <Notice kind="error">{error}</Notice> : null}

      {!loading && stores.length === 0 ? (
        <Card>
          <Text style={styles.body}>No stores yet. Add your first store to start setting up staff and inventory.</Text>
        </Card>
      ) : null}

      {stores.map((store) => (
        <Pressable
          key={store.id}
          onPress={() => router.push({ pathname: "/stores/[id]", params: { id: store.id } })}
          accessibilityRole="button"
          style={({ pressed }) => [styles.item, { opacity: pressed ? 0.85 : 1 }]}
        >
          <View style={styles.itemHead}>
            <Text style={styles.itemName}>{store.name}</Text>
            <Badge label={store.status === "active" ? "Active" : "Inactive"} tone={store.status === "active" ? "good" : "bad"} />
          </View>
          <Text style={styles.itemMeta}>
            {store.code}
            {store.gstEnabled ? " · GST on" : " · GST off"}
          </Text>
        </Pressable>
      ))}
    </Screen>
  );
}

function NavButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={styles.nav}>
      <Text style={styles.navText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  navRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  nav: { flex: 1, minWidth: 125, borderWidth: 1, borderColor: colors.line, borderRadius: 10, paddingVertical: 12, alignItems: "center", backgroundColor: colors.white },
  navText: { fontSize: 12, fontWeight: "800", color: colors.charcoal },
  body: { color: colors.muted, fontSize: 15, lineHeight: 21 },
  item: { backgroundColor: colors.white, padding: spacing.lg, borderRadius: 14, borderWidth: 1, borderColor: colors.line, gap: spacing.sm, shadowColor: colors.charcoal, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.035, shadowRadius: 7, elevation: 1 },
  itemHead: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: spacing.sm },
  itemName: { fontSize: 15, lineHeight: 21, fontWeight: "800", color: colors.charcoal, flexShrink: 1 },
  itemMeta: { fontSize: 12, color: colors.muted },
});
