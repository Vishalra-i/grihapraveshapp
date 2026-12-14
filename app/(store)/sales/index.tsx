import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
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
  const [search, setSearch] = useState("");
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
  const outstanding = (invoices ?? [])
    .filter((i) => i.status === "active")
    .reduce((t, i) => t + i.dueAmount, 0);

  const visibleInvoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return invoices ?? [];
    return (invoices ?? []).filter((inv) =>
      [inv.invoiceNo, inv.customerName, inv.customerPhone].some((value) => value.toLowerCase().includes(q)),
    );
  }, [invoices, search]);

  return (
    <Screen title="Sales & invoices" subtitle="Manage customer bills, payment status and sales records."
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} tintColor={colors.gold} />}>
      <Stack.Screen options={{ title: "Sales", headerShown: false }} />
      <View style={styles.heroRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>SALES MANAGEMENT</Text>
          <Text style={styles.heroTitle}>Every sale, clearly tracked.</Text>
          <Text style={styles.heroSub}>Your invoices and collections in one place.</Text>
        </View>
        <Badge label="LIVE RECORDS" tone="info" />
      </View>

      <View style={styles.summaryGrid}>
        <SummaryCard icon="trending-up-outline" label="Today's billed" value={formatMoney(todayTotal)} hint="Active invoices today" />
        <SummaryCard icon="receipt-outline" label="Invoices shown" value={String(invoices?.length ?? "—")} hint="Current status filter" />
        <SummaryCard icon="time-outline" label="Outstanding" value={formatMoney(outstanding)} hint="Unpaid active invoices" warning />
      </View>

      <View style={styles.toolbar}>
        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={18} color={colors.muted} />
          <TextInput value={search} onChangeText={setSearch} placeholder="Search invoice, customer or phone"
            placeholderTextColor={colors.stone} autoCapitalize="none" autoCorrect={false}
            style={styles.searchInput} accessibilityLabel="Search invoices" />
          {search ? <Pressable onPress={() => setSearch("")} accessibilityRole="button" accessibilityLabel="Clear search"><Ionicons name="close-circle" size={17} color={colors.stone} /></Pressable> : null}
        </View>
        <View style={styles.createButton}><PrimaryButton title="New sale" onPress={() => router.push("/sales/new")} /></View>
      </View>

      <View style={styles.secondaryActions}>
        <SecondaryAction icon="people-outline" label="Customers" onPress={() => router.push("/customers")} />
        <SecondaryAction icon="shield-checkmark-outline" label="Approval requests" onPress={() => router.push("/sales/requests")} />
      </View>

      <View style={styles.listHeading}>
        <View>
          <Text style={styles.sectionTitle}>Invoice register</Text>
          <Text style={styles.sectionSub}>{visibleInvoices.length} matching invoice{visibleInvoices.length === 1 ? "" : "s"}</Text>
        </View>
        <Badge label={filter === "all" ? "ALL STATUS" : filter.toUpperCase()} tone="neutral" />
      </View>

      <Chips options={[{ value: "all", label: "All invoices" }, { value: "active", label: "Active" }, { value: "cancelled", label: "Cancelled" }]} value={filter} onChange={setFilter} />
      {error ? <Notice kind="error">{error}</Notice> : null}

      {invoices && visibleInvoices.length === 0 ? (
        <Card style={styles.emptyCard}>
          <View style={styles.emptyIcon}><Ionicons name="receipt-outline" size={24} color={colors.muted} /></View>
          <Text style={styles.emptyTitle}>{search ? "No matching invoices" : "No invoices yet"}</Text>
          <Text style={styles.emptyText}>{search ? "Try a different invoice number, customer name or phone." : "Create your first sale to start building your invoice register."}</Text>
          {!search ? <PrimaryButton title="Create first sale" onPress={() => router.push("/sales/new")} /> : null}
        </Card>
      ) : null}

      <View style={styles.invoiceList}>
        {visibleInvoices.map((inv) => (
          <Pressable key={inv.id} onPress={() => router.push({ pathname: "/sales/[id]", params: { id: inv.id } })}
            accessibilityRole="button" style={({ pressed }) => [styles.invoiceCard, pressed && styles.pressed]}>
            <View style={styles.invoiceTop}>
              <View style={styles.invoiceIdentity}>
                <View style={styles.invoiceGlyph}><Ionicons name="document-text-outline" size={18} color={colors.gold} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.invoiceNo}>{inv.invoiceNo}</Text>
                  <Text style={styles.invoiceDate}>{formatDateTime(inv.createdAt)}</Text>
                </View>
              </View>
              <Badge label={inv.status === "cancelled" ? "CANCELLED" : inv.approvedOversell ? "OVERRIDE APPROVED" : "ACTIVE"}
                tone={inv.status === "cancelled" ? "bad" : inv.approvedOversell ? "warn" : "good"} />
            </View>
            <View style={styles.invoiceCustomerBlock}>
              <Text style={styles.customerName} numberOfLines={1}>{inv.customerName || "Walk-in customer"}</Text>
              {inv.customerPhone ? <Text style={styles.customerPhone}>{inv.customerPhone}</Text> : null}
            </View>
            <View style={styles.invoiceDivider} />
            <View style={styles.invoiceBottom}>
              <View style={styles.invoicePayment}>
                <Badge label={paymentLabel(inv.paymentMode).toUpperCase()} tone="info" />
                {inv.status === "active" ? <Badge label={inv.dueAmount > 0 ? (inv.paidAmount > 0 ? "PARTIALLY PAID" : "PAYMENT DUE") : "PAID"} tone={inv.dueAmount > 0 ? "warn" : "good"} /> : null}
              </View>
              <View style={styles.amountBlock}>
                <Text style={styles.amountLabel}>INVOICE TOTAL</Text>
                <Text style={styles.amountValue}>{formatMoney(inv.grandTotal)}</Text>
                {inv.dueAmount > 0 && inv.status === "active" ? <Text style={styles.dueText}>Due {formatMoney(inv.dueAmount)}</Text> : null}
              </View>
            </View>
            <View style={styles.openHint}>
              <Text style={styles.openHintText}>View invoice details</Text>
              <Ionicons name="arrow-up-right" size={14} color={colors.gold} />
            </View>
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}

function SummaryCard({ icon, label, value, hint, warning = false }: { icon: React.ComponentProps<typeof Ionicons>["name"]; label: string; value: string; hint: string; warning?: boolean }) {
  return (
    <View style={styles.summaryCard}>
      <View style={[styles.summaryIcon, warning && { backgroundColor: colors.warningBg }]}>
        <Ionicons name={icon} size={17} color={warning ? colors.warning : colors.gold} />
      </View>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={styles.summaryValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={styles.summaryHint}>{hint}</Text>
    </View>
  );
}

function SecondaryAction({ icon, label, onPress }: { icon: React.ComponentProps<typeof Ionicons>["name"]; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.secondaryAction} accessibilityRole="button">
      <Ionicons name={icon} size={16} color={colors.charcoal} />
      <Text style={styles.secondaryActionText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  heroRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: spacing.md, padding: spacing.lg, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 16 },
  eyebrow: { color: colors.gold, fontSize: 9, fontWeight: "900", letterSpacing: 1.5, marginBottom: 5 },
  heroTitle: { color: colors.charcoal, fontSize: 19, fontWeight: "900", letterSpacing: -0.4 },
  heroSub: { color: colors.muted, fontSize: 12, lineHeight: 18, marginTop: 4 },
  summaryGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  summaryCard: { flexBasis: "30%", flexGrow: 1, minWidth: 145, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 14, padding: spacing.md, gap: 6 },
  summaryIcon: { width: 32, height: 32, borderRadius: 9, alignItems: "center", justifyContent: "center", backgroundColor: "#EAF1FF" },
  summaryLabel: { color: colors.muted, fontSize: 11, fontWeight: "700" },
  summaryValue: { color: colors.charcoal, fontSize: 17, fontWeight: "900", letterSpacing: -0.35 },
  summaryHint: { color: colors.muted, fontSize: 10 },
  toolbar: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.md },
  searchBox: { flex: 1, minWidth: 220, minHeight: 48, flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.md, backgroundColor: colors.white, borderRadius: 11, borderWidth: 1, borderColor: colors.line },
  searchInput: { flex: 1, minWidth: 0, color: colors.ink, fontSize: 14, paddingVertical: 10 },
  createButton: { minWidth: 145 },
  secondaryActions: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  secondaryAction: { flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: spacing.md, paddingVertical: 10, backgroundColor: "#EAF1FF", borderRadius: 10 },
  secondaryActionText: { color: colors.charcoal, fontSize: 12, fontWeight: "700" },
  listHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm, marginTop: spacing.sm },
  sectionTitle: { color: colors.charcoal, fontSize: 17, fontWeight: "900" },
  sectionSub: { color: colors.muted, fontSize: 11, marginTop: 3 },
  invoiceList: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  invoiceCard: { flexBasis: "48%", flexGrow: 1, minWidth: 280, maxWidth: 560, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 15, padding: spacing.lg, gap: spacing.md, shadowColor: colors.charcoal, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.035, shadowRadius: 8, elevation: 1 },
  invoiceTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: spacing.sm },
  invoiceIdentity: { flexDirection: "row", alignItems: "center", gap: spacing.sm, flex: 1 },
  invoiceGlyph: { width: 36, height: 36, borderRadius: 10, backgroundColor: "#EAF1FF", alignItems: "center", justifyContent: "center" },
  invoiceNo: { color: colors.charcoal, fontSize: 13, fontWeight: "900" },
  invoiceDate: { color: colors.muted, fontSize: 10, marginTop: 3 },
  invoiceCustomerBlock: { gap: 3 },
  customerName: { color: colors.ink, fontSize: 15, fontWeight: "800" },
  customerPhone: { color: colors.muted, fontSize: 11 },
  invoiceDivider: { height: 1, backgroundColor: colors.line },
  invoiceBottom: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: spacing.md },
  invoicePayment: { flex: 1, flexDirection: "row", alignItems: "flex-start", flexWrap: "wrap", gap: 6 },
  amountBlock: { alignItems: "flex-end", maxWidth: "52%" },
  amountLabel: { color: colors.muted, fontSize: 9, fontWeight: "800", letterSpacing: 0.9 },
  amountValue: { color: colors.charcoal, fontSize: 18, fontWeight: "900", marginTop: 3 },
  dueText: { color: colors.warning, fontSize: 11, fontWeight: "700", marginTop: 3 },
  openHint: { flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 5, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: spacing.sm },
  openHintText: { color: colors.muted, fontSize: 10, fontWeight: "700" },
  emptyCard: { alignItems: "center", padding: spacing.xl, gap: spacing.sm },
  emptyIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: "#EAF1FF", alignItems: "center", justifyContent: "center" },
  emptyTitle: { color: colors.charcoal, fontSize: 15, fontWeight: "900" },
  emptyText: { color: colors.muted, fontSize: 12, textAlign: "center", lineHeight: 18, marginBottom: spacing.sm },
  pressed: { opacity: 0.78 },
});
