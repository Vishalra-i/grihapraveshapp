import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { Stack, useRouter } from "expo-router";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { CatalogueItem } from "@/lib/inventory";
import { colors, spacing } from "@/lib/theme";
import { Badge, Card, Notice, PrimaryButton, Screen } from "@/components/ui";

export default function ItemsScreen() {
  const router = useRouter();
  const { token } = useAuth();
  const [items, setItems] = useState<CatalogueItem[]>([]);
  const [includeInactive, setIncludeInactive] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const result = await api<{ items: CatalogueItem[] }>(`/api/items?includeInactive=${includeInactive}`, { token });
      setItems(result.items);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [token, includeInactive]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <Screen title="Item catalogue" subtitle="Items are shared by all stores. Each store's stock is set on the item.">
      <Stack.Screen options={{ title: "Items" }} />
      <PrimaryButton title="New item" onPress={() => router.push("/items/new")} />
      <View style={styles.filter}>
        <Text style={styles.filterText}>Show inactive items</Text>
        <Switch value={includeInactive} onValueChange={setIncludeInactive} trackColor={{ true: colors.gold, false: "#CFC8B9" }} />
      </View>
      {error ? <Notice kind="error">{error}</Notice> : null}
      {!loading && items.length === 0 ? <Card><Text style={styles.muted}>No items yet. Add your first item.</Text></Card> : null}

      {items.map((item) => (
        <Pressable key={item.id} onPress={() => router.push({ pathname: "/items/[id]", params: { id: item.id } })} accessibilityRole="button" style={styles.item}>
          <View style={styles.head}>
            <Text style={styles.name}>{item.name}</Text>
            {item.isActive ? null : <Badge label="Inactive" tone="bad" />}
          </View>
          <Text style={styles.muted}>{item.sku} · {item.category} · per {item.unit}</Text>
          <Text style={styles.muted}>Sale ₹{item.salePrice} · Purchase ₹{item.purchasePrice}</Text>
        </Pressable>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  filter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  filterText: { fontSize: 14, fontWeight: "600", color: colors.charcoal },
  item: { backgroundColor: colors.white, padding: spacing.lg, borderRadius: 14, borderWidth: 1, borderColor: colors.line, gap: spacing.sm, shadowColor: colors.charcoal, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.03, shadowRadius: 7, elevation: 1 },
  head: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: spacing.sm },
  name: { fontSize: 15, lineHeight: 21, fontWeight: "800", color: colors.ink, flexShrink: 1 },
  muted: { fontSize: 12, lineHeight: 18, color: colors.muted },
});
