import { useCallback, useEffect, useState } from "react";
import { Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { formatQty } from "@/lib/inventory";
import { formatMoney, paymentLabel, type StoreDashboard } from "@/lib/sales";
import { colors, spacing } from "@/lib/theme";
import { Badge, Card, Notice, PrimaryButton, Screen } from "@/components/ui";

export default function StoreDashboardScreen() {
  const router = useRouter();
  const { token, user } = useAuth();
  const [data, setData] = useState<StoreDashboard | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const isManager = user?.role === "storeManager";

  const load = useCallback(async () => {
    if (!isManager) return;
    try {
      const result = await api<StoreDashboard>("/api/dashboard/store", { token });
      setData(result);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setRefreshing(false);
    }
  }, [token, isManager]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!isManager) {
    return (
      <Screen title="Dashboard" subtitle={`Signed in as ${user?.name ?? ""}`}>
        <Card>
          <Text style={styles.body}>Use the Sales, Purchases and Inventory tabs to do today's work. The store dashboard is for store managers.</Text>
        </Card>
        <PrimaryButton title="Sales and stock reports" variant="outline" onPress={() => router.push("/reports")} />
      </Screen>
    );
  }

  return (
    <Screen
      title={data?.storeName ?? "Dashboard"}
      subtitle="Sales, stock and orders for this store"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} tintColor={colors.charcoal} />}
    >
      {error ? <Notice kind="error">{error}</Notice> : null}
      <PrimaryButton title="Sales and stock reports" variant="outline" onPress={() => router.push("/reports")} />
      {data ? (
        <>
          <View style={styles.grid}>
            <Metric label="Today's sales" value={formatMoney(data.todaySales)} hint={`${data.todayOrders} orders`} />
            <Metric label="This month" value={formatMoney(data.monthSales)} />
            <Metric label="All-time sales" value={formatMoney(data.allTimeSales)} hint={`${data.allTimeOrders} orders`} />
            <Metric label="Low stock" value={String(data.lowStockCount)} tone={data.lowStockCount > 0 ? "warn" : undefined} />
          </View>

          {data.negativeStockCount > 0 ? (
            <Card>
              <Text style={styles.heading}>Stock below zero</Text>
              <Text style={styles.muted}>These sales were approved by the admin beyond the stock on hand. Buy or count stock to correct them.</Text>
              {data.negativeStock.map((i) => (
                <Text key={i.itemId} style={styles.body}>{i.name} ({i.sku}): {formatQty(i.quantity)} {i.unit}</Text>
              ))}
            </Card>
          ) : null}

          <Card>
            <Text style={styles.heading}>Low stock</Text>
            {data.lowStock.length === 0 ? <Text style={styles.muted}>Nothing is low right now.</Text> : null}
            {data.lowStock.map((i) => (
              <Pressable key={i.itemId} onPress={() => router.push({ pathname: "/inventory/[itemId]", params: { itemId: i.itemId } })} accessibilityRole="button" style={styles.row}>
                <Text style={[styles.body, { flex: 1 }]}>{i.name} <Text style={styles.muted}>({i.sku})</Text></Text>
                <Badge label={`${formatQty(i.quantity)} / alert ${formatQty(i.lowStockLevel)} ${i.unit}`} tone="warn" />
              </Pressable>
            ))}
          </Card>

          <Card>
            <Text style={styles.heading}>Not sold in the last 90 days</Text>
            <Text style={styles.muted}>Items with stock that have not sold recently. Consider a discount or moving them.</Text>
            {data.notSold90Days.length === 0 ? <Text style={styles.muted}>Every stocked item has sold recently.</Text> : null}
            {data.notSold90Days.map((i) => (
              <Text key={i.itemId} style={styles.body}>{i.name} ({i.sku}): {formatQty(i.quantity)} {i.unit}</Text>
            ))}
          </Card>

          <Card>
            <Text style={styles.heading}>Recent sales</Text>
            {data.recentInvoices.length === 0 ? <Text style={styles.muted}>No sales yet.</Text> : null}
            {data.recentInvoices.map((inv) => (
              <Pressable key={inv.id} onPress={() => router.push({ pathname: "/sales/[id]", params: { id: inv.id } })} accessibilityRole="button" style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.body}>{inv.invoiceNo}</Text>
                  <Text style={styles.muted}>{inv.customerName} · {paymentLabel(inv.paymentMode)} · {formatDateTime(inv.createdAt)}</Text>
                </View>
                <Text style={styles.amount}>{formatMoney(inv.grandTotal)}</Text>
              </Pressable>
            ))}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

function Metric({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: "warn" }) {
  return (
    <View style={[styles.metric, tone === "warn" ? styles.metricWarn : null]}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue}>{value}</Text>
      {hint ? <Text style={styles.muted}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  metric: { flexBasis: "47%", flexGrow: 1, backgroundColor: colors.white, padding: spacing.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line, gap: 4 },
  metricWarn: { backgroundColor: colors.warningBg },
  metricLabel: { fontSize: 13, color: colors.muted },
  metricValue: { fontSize: 20, fontWeight: "700", color: colors.charcoal },
  heading: { fontSize: 16, fontWeight: "700", color: colors.charcoal },
  body: { fontSize: 14, color: colors.ink, lineHeight: 20 },
  muted: { fontSize: 13, color: colors.muted, lineHeight: 19 },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  amount: { fontSize: 15, fontWeight: "700", color: colors.charcoal },
});
