import { useCallback, useEffect, useState } from "react";
import { Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { Stack, useRouter } from "expo-router";
import { useAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { paymentLabel, type SaleRequest } from "@/lib/sales";
import { colors, spacing } from "@/lib/theme";
import { Badge, Notice, Screen } from "@/components/ui";
import { Chips } from "@/components/Chips";

export default function SaleApprovalsScreen() {
  const router = useRouter();
  const { token } = useAuth();
  const [requests, setRequests] = useState<SaleRequest[] | null>(null);
  const [filter, setFilter] = useState<"pending" | "all">("pending");
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const query = filter === "pending" ? "?status=pending" : "";
      const result = await api<{ requests: SaleRequest[] }>(`/api/sale-approvals${query}`, { token });
      setRequests(result.requests);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setRefreshing(false);
    }
  }, [token, filter]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <Screen
      title="Sale requests"
      subtitle="Sales that need stock the store does not have. Approving creates the invoice and moves stock below zero for that sale."
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} tintColor={colors.charcoal} />}
    >
      <Stack.Screen options={{ title: "Sale requests", headerShown: false }} />
      <Chips options={[{ value: "pending", label: "Waiting for decision" }, { value: "all", label: "All" }]} value={filter} onChange={setFilter} />
      {error ? <Notice kind="error">{error}</Notice> : null}
      {requests && requests.length === 0 ? <Text style={styles.muted}>Nothing waiting for a decision.</Text> : null}
      {requests?.map((r) => (
        <Pressable key={r.id} onPress={() => router.push({ pathname: "/sale-approvals/[id]", params: { id: r.id } })} accessibilityRole="button" style={styles.item}>
          <View style={styles.head}>
            <Text style={styles.name}>{r.customerName || "Walk-in customer"}</Text>
            <Badge label={r.status[0]!.toUpperCase() + r.status.slice(1)} tone={r.status === "pending" ? "warn" : r.status === "approved" ? "good" : "neutral"} />
          </View>
          <Text style={styles.muted}>{paymentLabel(r.paymentMode)} · {r.lines.length} item(s) · requested by {r.requestedByEmail}</Text>
          <Text style={styles.muted}>{formatDateTime(r.createdAt)}</Text>
        </Pressable>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  item: { backgroundColor: colors.white, padding: spacing.lg, borderRadius: 14, borderWidth: 1, borderColor: colors.line, gap: spacing.sm, shadowColor: colors.charcoal, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.03, shadowRadius: 7, elevation: 1 },
  head: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: spacing.sm },
  name: { fontSize: 15, lineHeight: 21, fontWeight: "800", color: colors.ink, flexShrink: 1 },
  muted: { fontSize: 12, color: colors.muted, lineHeight: 18 },
});
