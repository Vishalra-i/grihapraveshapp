import { useCallback, useEffect, useState } from "react";
import { Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { Stack, useRouter } from "expo-router";
import { useAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { formatMoney, paymentLabel, type Invoice } from "@/lib/sales";
import { colors, spacing } from "@/lib/theme";
import { Badge, Card, Notice, PrimaryButton, Screen } from "@/components/ui";
import { Chips } from "@/components/Chips";

type Filter = "all" | "active" | "cancelled";

export default function SalesScreen() {
  const router = useRouter();
  const { token } = useAuth();
  const [invoices, setInvoices] = useState<Invoice[] | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const query = filter === "all" ? "" : `?status=${filter}`;
      const result = await api<{ invoices: Invoice[] }>(`/api/invoices${query}`, { token });
      setInvoices(result.invoices);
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

  const todayTotal = (invoices ?? [])
    .filter((i) => i.status === "active" && new Date(i.createdAt).toDateString() === new Date().toDateString())
    .reduce((t, i) => t + i.grandTotal, 0);

  return (
    <Screen
      title="Sales"
      subtitle={invoices ? `Today: ${formatMoney(todayTotal)}` : "Loading…"}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} tintColor={colors.charcoal} />}
    >
      <Stack.Screen options={{ title: "Sales", headerShown: false }} />
      <View style={styles.actions}>
        <PrimaryButton title="New sale" onPress={() => router.push("/sales/new")} />
        <Pressable onPress={() => router.push("/customers")} style={styles.link} accessibilityRole="button">
          <Text style={styles.linkText}>Customers</Text>
        </Pressable>
        <Pressable onPress={() => router.push("/day-closing")} style={styles.link} accessibilityRole="button">
          <Text style={styles.linkText}>Day closing</Text>
        </Pressable>
        <Pressable onPress={() => router.push("/expenses")} style={styles.link} accessibilityRole="button">
          <Text style={styles.linkText}>Expenses</Text>
        </Pressable>
        <Pressable onPress={() => router.push("/monthly")} style={styles.link} accessibilityRole="button">
          <Text style={styles.linkText}>Monthly closing</Text>
        </Pressable>
        <Pressable onPress={() => router.push("/sales/requests")} style={styles.link} accessibilityRole="button">
          <Text style={styles.linkText}>Approval requests</Text>
        </Pressable>
      </View>
      <Chips
        options={[
          { value: "all", label: "All" },
          { value: "active", label: "Active" },
          { value: "cancelled", label: "Cancelled" },
        ]}
        value={filter}
        onChange={setFilter}
      />
      {error ? <Notice kind="error">{error}</Notice> : null}
      {invoices && invoices.length === 0 ? <Card><Text style={styles.muted}>No sales yet. Tap New sale to bill a customer.</Text></Card> : null}

      {invoices?.map((inv) => (
        <Pressable key={inv.id} onPress={() => router.push({ pathname: "/sales/[id]", params: { id: inv.id } })} accessibilityRole="button" style={({ pressed }) => [styles.item, { opacity: pressed ? 0.85 : 1 }]}>
          <View style={styles.head}>
            <Text style={styles.no}>{inv.invoiceNo}</Text>
            {inv.status === "cancelled" ? <Badge label="Cancelled" tone="bad" /> : inv.approvedOversell ? <Badge label="Approved" tone="warn" /> : null}
          </View>
          <Text style={styles.name}>{inv.customerName}</Text>
          <Text style={styles.muted}>
            {formatMoney(inv.grandTotal)} · {paymentLabel(inv.paymentMode)}
            {inv.dueAmount > 0 ? ` · due ${formatMoney(inv.dueAmount)}` : ""}
          </Text>
          <Text style={styles.muted}>{formatDateTime(inv.createdAt)}</Text>
        </Pressable>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { gap: spacing.sm },
  link: { alignItems: "center", paddingVertical: spacing.sm },
  linkText: { fontSize: 14, fontWeight: "700", color: colors.charcoal, textDecorationLine: "underline" },
  item: { backgroundColor: colors.white, padding: spacing.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line, gap: 4 },
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  no: { fontSize: 15, fontWeight: "700", color: colors.charcoal },
  name: { fontSize: 15, fontWeight: "600", color: colors.ink },
  muted: { fontSize: 13, color: colors.muted },
});
