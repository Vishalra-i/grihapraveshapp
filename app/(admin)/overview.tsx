import { useCallback, useEffect, useState } from "react";
import { Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { Stack, useRouter } from "expo-router";
import { useAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { formatMoney, type AllStoresDashboard } from "@/lib/sales";
import { colors, spacing } from "@/lib/theme";
import { Badge, Card, Notice, Screen } from "@/components/ui";

export default function OverviewScreen() {
  const router = useRouter();
  const { token } = useAuth();
  const [data, setData] = useState<AllStoresDashboard | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await api<AllStoresDashboard>("/api/dashboard/all", { token }));
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setRefreshing(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <Screen
      title="Overview"
      subtitle="Every Griha Pravesh store"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} tintColor={colors.charcoal} />}
    >
      <Stack.Screen options={{ title: "Overview" }} />
      {error ? <Notice kind="error">{error}</Notice> : null}
      {data ? (
        <>
          <View style={styles.grid}>
            <Metric label="Today, all stores" value={formatMoney(data.totals.todaySales)} />
            <Metric label="This month" value={formatMoney(data.totals.monthSales)} />
            <Metric label="All-time sales" value={formatMoney(data.totals.allTimeSales)} hint={`${data.totals.allTimeOrders} orders`} />
            <Metric label="Items low in stock" value={String(data.totals.lowStockCount)} />
          </View>

          <Text style={styles.section}>By store</Text>
          {data.stores.map((s) => (
            <Pressable key={s.storeId} onPress={() => router.push({ pathname: "/stores/[id]", params: { id: s.storeId } })} accessibilityRole="button" style={styles.store}>
              <View style={styles.head}>
                <Text style={styles.name}>{s.name}</Text>
                {s.status === "inactive" ? <Badge label="Inactive" tone="bad" /> : null}
              </View>
              <Text style={styles.muted}>{s.code}{s.gstEnabled ? " · GST on" : ""} · {s.lowStockCount} low-stock items</Text>
              <View style={styles.numbers}>
                <Text style={styles.body}>Today {formatMoney(s.todaySales)} ({s.todayOrders})</Text>
                <Text style={styles.body}>Month {formatMoney(s.monthSales)}</Text>
                <Text style={styles.body}>All-time {formatMoney(s.allTimeSales)}</Text>
              </View>
            </Pressable>
          ))}
          {data.stores.length === 0 ? <Card><Text style={styles.muted}>No stores yet.</Text></Card> : null}
        </>
      ) : null}
    </Screen>
  );
}

function Metric({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue}>{value}</Text>
      {hint ? <Text style={styles.muted}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  metric: { flexBasis: "47%", flexGrow: 1, minWidth: 145, backgroundColor: colors.white, padding: spacing.lg, borderRadius: 14, borderWidth: 1, borderColor: colors.line, gap: 6, shadowColor: colors.charcoal, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.035, shadowRadius: 7, elevation: 1 },
  metricLabel: { fontSize: 13, color: colors.muted },
  metricValue: { fontSize: 20, fontWeight: "700", color: colors.charcoal },
  section: { fontSize: 18, fontWeight: "700", color: colors.charcoal, marginTop: spacing.md },
  store: { backgroundColor: colors.white, padding: spacing.lg, borderRadius: 14, borderWidth: 1, borderColor: colors.line, gap: 7, shadowColor: colors.charcoal, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.035, shadowRadius: 7, elevation: 1 },
  head: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: spacing.sm },
  name: { fontSize: 15, lineHeight: 21, fontWeight: "800", color: colors.ink, flexShrink: 1 },
  muted: { fontSize: 12, lineHeight: 18, color: colors.muted },
  numbers: { gap: 2, marginTop: spacing.xs },
  body: { fontSize: 14, color: colors.ink },
});
