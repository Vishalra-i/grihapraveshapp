import { useCallback, useEffect, useState } from "react";
import {
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { formatQty } from "@/lib/inventory";
import { formatMoney, paymentLabel, type StoreDashboard } from "@/lib/sales";
import { colors, spacing } from "@/lib/theme";
import { Badge, Card, Notice, PrimaryButton, Screen } from "@/components/ui";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

export default function StoreDashboardScreen() {
  const router = useRouter();
  const { token, user, store } = useAuth();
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

  const refresh = useCallback(() => {
    setRefreshing(true);
    void load();
  }, [load]);

  if (!isManager) {
    return (
      <Screen title="Dashboard" subtitle={`Signed in as ${user?.name ?? ""}`}>
        <Card>
          <Text style={styles.body}>Use the Sales, Purchases and Inventory tabs to manage today's work. The performance dashboard is available to store managers.</Text>
        </Card>
        <PrimaryButton title="Open sales and stock reports" variant="outline" onPress={() => router.push("/reports")} />
      </Screen>
    );
  }

  const storeName = data?.storeName ?? store?.name ?? "Your store";
  const initials = user?.name?.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() ?? "GM";
  const monthOrders = data?.monthOrders;

  return (
    <Screen
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.gold} />}
    >
      <View style={styles.topBar}>
        <View style={styles.brandMark}>
          <Ionicons name="business-outline" size={19} color={colors.gold} />
        </View>
        <View style={styles.topBarText}>
          <Text style={styles.eyebrow}>GRIHA PRAVESH · BUSINESS</Text>
          <Text style={styles.storeName} numberOfLines={1}>{storeName}</Text>
        </View>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials}</Text>
        </View>
      </View>

      <View style={styles.greeting}>
        <View style={{ flex: 1 }}>
          <Text style={styles.greetingTitle}>Good {getGreeting()}, {user?.name?.split(" ")[0] ?? "there"}</Text>
          <Text style={styles.greetingSub}>Here is your store's performance at a glance.</Text>
        </View>
        <Badge label="STORE MANAGER" tone="info" />
      </View>

      <View style={styles.sectionHeading}>
        <View>
          <Text style={styles.sectionTitle}>Business overview</Text>
          <Text style={styles.sectionSub}>Real-time sales and operations</Text>
        </View>
        <Pressable onPress={() => router.push("/reports")} style={styles.iconButton} accessibilityRole="button" accessibilityLabel="Open reports">
          <Ionicons name="analytics-outline" size={19} color={colors.charcoal} />
        </Pressable>
      </View>

      {error ? <Notice kind="error">{error}</Notice> : null}

      {data ? (
        <>
          <View style={styles.heroCard}>
            <View style={styles.heroTop}>
              <View style={styles.heroLabelWrap}>
                <Ionicons name="trending-up-outline" size={15} color={colors.gold} />
                <Text style={styles.heroLabel}>TODAY'S REVENUE</Text>
              </View>
              <Badge label="TODAY" tone="info" />
            </View>
            <Text style={styles.heroValue}>{formatMoney(data.todaySales)}</Text>
            <View style={styles.heroFooter}>
              <View style={styles.heroOrders}>
                <Ionicons name="receipt-outline" size={15} color="#D7C5A8" />
                <Text style={styles.heroOrdersText}>{data.todayOrders} orders today</Text>
              </View>
              <Text style={styles.heroCaption}>Sales performance</Text>
            </View>
            <View pointerEvents="none" style={styles.heroDecoration}>
              <Ionicons name="stats-chart" size={90} color="#FFFFFF" />
            </View>
          </View>

          <View style={styles.metricsGrid}>
            <MetricCard
              icon="calendar-outline"
              label="This month"
              value={formatMoney(data.monthSales)}
              hint={monthOrders === undefined ? "Monthly revenue" : `${monthOrders} orders`}
              accent="gold"
              badge="MONTH TO DATE"
              badgeTone="info"
            />
            <MetricCard
              icon="wallet-outline"
              label="All-time revenue"
              value={formatMoney(data.allTimeSales)}
              hint={`${data.allTimeOrders} total orders`}
              badge="LIFETIME"
              badgeTone="neutral"
            />
            <MetricCard
              icon="alert-circle-outline"
              label="Low stock"
              value={String(data.lowStockCount)}
              hint="Items to replenish"
              accent={data.lowStockCount > 0 ? "warning" : "success"}
              badge={data.lowStockCount > 0 ? "RESTOCK" : "HEALTHY"}
              badgeTone={data.lowStockCount > 0 ? "warn" : "good"}
            />
            <MetricCard
              icon="layers-outline"
              label="Negative stock"
              value={String(data.negativeStockCount)}
              hint="Stock discrepancies"
              accent={data.negativeStockCount > 0 ? "danger" : "success"}
              badge={data.negativeStockCount > 0 ? "CHECK" : "CLEAR"}
              badgeTone={data.negativeStockCount > 0 ? "bad" : "good"}
            />
          </View>

          <View style={styles.sectionHeading}>
            <View>
              <Text style={styles.sectionTitle}>Quick actions</Text>
              <Text style={styles.sectionSub}>Get things done faster</Text>
            </View>
          </View>
          <View style={styles.actionsGrid}>
            <ActionTile icon="add-circle-outline" label="Create sale" detail="New invoice" onPress={() => router.push("/sales/new")} primary />
            <ActionTile icon="receipt-outline" label="All invoices" detail="View sales" onPress={() => router.push("/sales")} />
            <ActionTile icon="people-outline" label="Customers" detail="Customer accounts" onPress={() => router.push("/customers")} />
            <ActionTile icon="bar-chart-outline" label="Reports" detail="Business insights" onPress={() => router.push("/reports")} />
          </View>

          {data.negativeStockCount > 0 ? (
            <View style={styles.alertCard}>
              <View style={styles.alertHeader}>
                <View style={[styles.alertIcon, { backgroundColor: colors.dangerBg }]}>
                  <Ionicons name="warning-outline" size={19} color={colors.danger} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.alertTitle}>Negative stock detected</Text>
                  <Text style={styles.alertSub}>{data.negativeStockCount} item{data.negativeStockCount === 1 ? "" : "s"} need attention</Text>
                </View>
                <Badge label="Action needed" tone="bad" />
              </View>
              {data.negativeStock.slice(0, 4).map((item) => (
                <Pressable
                  key={item.itemId}
                  onPress={() => router.push({ pathname: "/inventory/[itemId]", params: { itemId: item.itemId } })}
                  style={styles.stockRow}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.stockName}>{item.name}</Text>
                    <Text style={styles.stockMeta}>{item.sku}</Text>
                  </View>
                  <Text style={[styles.stockQty, { color: colors.danger }]}>{formatQty(item.quantity)} {item.unit}</Text>
                  <Ionicons name="chevron-forward" size={16} color={colors.stone} />
                </Pressable>
              ))}
            </View>
          ) : null}

          <View style={styles.sectionHeading}>
            <View>
              <Text style={styles.sectionTitle}>Inventory health</Text>
              <Text style={styles.sectionSub}>Keep your store ready to sell</Text>
            </View>
            <Pressable onPress={() => router.push("/inventory")} style={styles.textAction} accessibilityRole="button">
              <Text style={styles.textActionLabel}>View inventory</Text>
              <Ionicons name="arrow-forward" size={14} color={colors.charcoal} />
            </Pressable>
          </View>

          <View style={styles.inventorySummary}>
            <View style={styles.inventoryStat}>
              <View style={[styles.inventoryIcon, { backgroundColor: colors.warningBg }]}>
                <Ionicons name="alert-circle-outline" size={18} color={colors.warning} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.inventoryLabel}>Low stock items</Text>
                <Text style={styles.inventoryHint}>At or below the alert level</Text>
              </View>
              <Text style={[styles.inventoryCount, { color: data.lowStockCount > 0 ? colors.warning : colors.success }]}>{data.lowStockCount}</Text>
            </View>
            {data.lowStock.length > 0 ? data.lowStock.slice(0, 4).map((item) => (
              <Pressable
                key={item.itemId}
                onPress={() => router.push({ pathname: "/inventory/[itemId]", params: { itemId: item.itemId } })}
                style={styles.stockRow}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.stockName}>{item.name}</Text>
                  <Text style={styles.stockMeta}>{item.sku} · Alert at {formatQty(item.lowStockLevel)} {item.unit}</Text>
                </View>
                <Text style={[styles.stockQty, { color: colors.warning }]}>{formatQty(item.quantity)} {item.unit}</Text>
                <Ionicons name="chevron-forward" size={16} color={colors.stone} />
              </Pressable>
            )) : (
              <Text style={styles.emptyInline}>All active items are above their low-stock thresholds.</Text>
            )}
          </View>

          <View style={styles.sectionHeading}>
            <View>
              <Text style={styles.sectionTitle}>Recent sales</Text>
              <Text style={styles.sectionSub}>Latest invoices from your store</Text>
            </View>
            <Pressable onPress={() => router.push("/sales")} style={styles.textAction} accessibilityRole="button">
              <Text style={styles.textActionLabel}>See all</Text>
              <Ionicons name="arrow-forward" size={14} color={colors.charcoal} />
            </Pressable>
          </View>

          <View style={styles.invoiceCard}>
            {data.recentInvoices.length === 0 ? (
              <View style={styles.emptyState}>
                <View style={styles.emptyIcon}><Ionicons name="receipt-outline" size={24} color={colors.stone} /></View>
                <Text style={styles.emptyTitle}>No sales yet</Text>
                <Text style={styles.emptyText}>Your recent invoices will appear here after the first sale.</Text>
                <Pressable onPress={() => router.push("/sales/new")} style={styles.emptyAction}>
                  <Text style={styles.emptyActionText}>Create your first sale</Text>
                  <Ionicons name="arrow-forward" size={15} color={colors.charcoal} />
                </Pressable>
              </View>
            ) : data.recentInvoices.map((invoice, index) => (
              <Pressable
                key={invoice.id}
                onPress={() => router.push({ pathname: "/sales/[id]", params: { id: invoice.id } })}
                style={({ pressed }) => [styles.invoiceRow, index === data.recentInvoices.length - 1 && styles.lastInvoiceRow, pressed && styles.pressed]}
                accessibilityRole="button"
              >
                <View style={styles.invoiceIcon}>
                  <Ionicons name="document-text-outline" size={18} color={colors.charcoal} />
                </View>
                <View style={styles.invoiceMain}>
                  <Text style={styles.invoiceNumber}>{invoice.invoiceNo}</Text>
                  <Text style={styles.invoiceCustomer} numberOfLines={1}>{invoice.customerName}</Text>
                  <Text style={styles.invoiceMeta}>{paymentLabel(invoice.paymentMode)} · {formatDateTime(invoice.createdAt)}</Text>
                </View>
                <View style={styles.invoiceAmountWrap}>
                  <Text style={styles.invoiceAmount}>{formatMoney(invoice.grandTotal)}</Text>
                  {invoice.status === "cancelled" ? (
                    <Badge label="Cancelled" tone="bad" />
                  ) : invoice.dueAmount > 0 ? (
                    <Badge label={`Due ${formatMoney(invoice.dueAmount)}`} tone="warn" />
                  ) : (
                    <Badge label="Paid" tone="good" />
                  )}
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.stone} />
              </Pressable>
            ))}
          </View>

          {data.notSold90Days.length > 0 ? (
            <View style={styles.slowStockCard}>
              <View style={styles.alertHeader}>
                <View style={[styles.alertIcon, { backgroundColor: colors.ivory }]}>
                  <Ionicons name="time-outline" size={18} color={colors.muted} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.alertTitle}>Not sold in 90 days</Text>
                  <Text style={styles.alertSub}>{data.notSold90Days.length} stocked items have no recent sales</Text>
                </View>
                <Badge label="Review" tone="neutral" />
              </View>
              {data.notSold90Days.slice(0, 3).map((item) => (
                <Pressable key={item.itemId} onPress={() => router.push({ pathname: "/inventory/[itemId]", params: { itemId: item.itemId } })} style={styles.stockRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.stockName}>{item.name}</Text>
                    <Text style={styles.stockMeta}>{item.sku}</Text>
                  </View>
                  <Text style={styles.stockQty}>{formatQty(item.quantity)} {item.unit}</Text>
                  <Ionicons name="chevron-forward" size={16} color={colors.stone} />
                </Pressable>
              ))}
            </View>
          ) : null}
        </>
      ) : !error ? (
        <View style={styles.loadingCard}>
          <Text style={styles.loadingTitle}>Loading your dashboard</Text>
          <Text style={styles.loadingText}>Fetching the latest store performance…</Text>
        </View>
      ) : (
        <View style={styles.loadingCard}>
          <Ionicons name="cloud-offline-outline" size={28} color={colors.muted} />
          <Text style={styles.loadingTitle}>Dashboard unavailable</Text>
          <Text style={styles.loadingText}>Check your connection and try again.</Text>
          <PrimaryButton title="Try again" onPress={() => { void load(); }} variant="outline" />
        </View>
      )}

      <View style={styles.footer}>
        <Text style={styles.footerText}>GRIHA PRAVESH</Text>
        <Text style={styles.footerSub}>Store operations · Secure workspace</Text>
      </View>
    </Screen>
  );
}

function MetricCard({ icon, label, value, hint, accent = "default", badge, badgeTone = "neutral" }: {
  icon: IconName;
  label: string;
  value: string;
  hint: string;
  accent?: "default" | "gold" | "warning" | "danger" | "success";
  badge?: string;
  badgeTone?: "neutral" | "good" | "warn" | "bad" | "info";
}) {
  const color = accent === "gold" ? colors.gold : accent === "warning" ? colors.warning : accent === "danger" ? colors.danger : accent === "success" ? colors.success : colors.charcoal;
  const bg = accent === "warning" ? colors.warningBg : accent === "danger" ? colors.dangerBg : accent === "success" ? colors.successBg : "#EAF1FF";
  return (
    <View style={styles.metricCard}>
      <View style={styles.metricTop}>
        <View style={[styles.metricIcon, { backgroundColor: bg }]}>
          <Ionicons name={icon} size={18} color={color} />
        </View>
        {badge ? <Badge label={badge} tone={badgeTone} /> : null}
      </View>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={styles.metricHint}>{hint}</Text>
    </View>
  );
}

function ActionTile({ icon, label, detail, onPress, primary = false }: {
  icon: IconName;
  label: string;
  detail: string;
  onPress: () => void;
  primary?: boolean;
}) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [
      styles.actionTile,
      primary && styles.actionTilePrimary,
      pressed && styles.pressed,
    ]}>
      <View style={[styles.actionIcon, primary && styles.actionIconPrimary]}>
        <Ionicons name={icon} size={19} color={primary ? colors.gold : colors.charcoal} />
      </View>
      <Text style={[styles.actionTitle, primary && styles.actionTitlePrimary]}>{label}</Text>
      <Text style={[styles.actionDetail, primary && styles.actionDetailPrimary]}>{detail}</Text>
    </Pressable>
  );
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "morning";
  if (hour < 17) return "afternoon";
  return "evening";
}

const styles = StyleSheet.create({
  topBar: { flexDirection: "row", alignItems: "center", gap: spacing.md, marginBottom: spacing.xl },
  brandMark: { width: 42, height: 42, borderRadius: 12, backgroundColor: colors.charcoal, alignItems: "center", justifyContent: "center" },
  topBarText: { flex: 1, gap: 2 },
  eyebrow: { fontSize: 9, letterSpacing: 1.5, fontWeight: "800", color: colors.muted },
  storeName: { fontSize: 18, fontWeight: "800", color: colors.charcoal },
  avatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, alignItems: "center", justifyContent: "center" },
  avatarText: { color: colors.charcoal, fontSize: 12, fontWeight: "800" },
  greeting: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: spacing.xl },
  greetingTitle: { fontSize: 23, lineHeight: 29, fontWeight: "800", letterSpacing: -0.5, color: colors.charcoal },
  greetingSub: { fontSize: 13, color: colors.muted, lineHeight: 19, marginTop: 4 },
  sectionHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: spacing.sm, marginBottom: spacing.sm },
  sectionTitle: { fontSize: 18, fontWeight: "800", color: colors.charcoal, letterSpacing: -0.3 },
  sectionSub: { color: colors.muted, fontSize: 12, marginTop: 3 },
  iconButton: { width: 38, height: 38, borderRadius: 11, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, alignItems: "center", justifyContent: "center" },
  heroCard: { backgroundColor: colors.charcoal, borderRadius: 18, padding: spacing.xl, gap: spacing.sm, overflow: "hidden", marginBottom: spacing.md },
  heroTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  heroLabelWrap: { flexDirection: "row", alignItems: "center", gap: 7 },
  heroLabel: { color: "#DCE7FA", fontSize: 10, letterSpacing: 1.3, fontWeight: "800" },
  heroValue: { color: colors.white, fontSize: 32, fontWeight: "800", letterSpacing: -0.8, marginTop: 6 },
  heroFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: spacing.md },
  heroOrders: { flexDirection: "row", alignItems: "center", gap: 7 },
  heroOrdersText: { color: "#E4ECF8", fontSize: 12, fontWeight: "600" },
  heroCaption: { color: "#AFC0D8", fontSize: 11 },
  heroDecoration: { position: "absolute", right: 12, bottom: 14, opacity: 0.07, transform: [{ rotate: "-12deg" }] },
  metricsGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md, marginBottom: spacing.lg },
  metricCard: { flexBasis: "46%", flexGrow: 1, minWidth: 135, backgroundColor: colors.white, borderRadius: 15, padding: spacing.lg, borderWidth: 1, borderColor: colors.line, gap: 7 },
  metricTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 38, marginBottom: 3 },
  metricIcon: { width: 36, height: 36, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  metricLabel: { fontSize: 12, color: colors.muted, fontWeight: "600" },
  metricValue: { color: colors.charcoal, fontSize: 18, fontWeight: "800", letterSpacing: -0.4 },
  metricHint: { color: colors.muted, fontSize: 11 },
  actionsGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md, marginBottom: spacing.lg },
  actionTile: { width: "47%", flexGrow: 1, backgroundColor: colors.white, borderRadius: 14, padding: spacing.md, borderWidth: 1, borderColor: colors.line, gap: 5 },
  actionTilePrimary: { backgroundColor: colors.charcoal, borderColor: colors.charcoal },
  actionIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: colors.ivory, alignItems: "center", justifyContent: "center", marginBottom: 3 },
  actionIconPrimary: { backgroundColor: "#263D60" },
  actionTitle: { color: colors.charcoal, fontSize: 14, fontWeight: "800" },
  actionTitlePrimary: { color: colors.white },
  actionDetail: { color: colors.muted, fontSize: 11 },
  actionDetailPrimary: { color: "#C7D4E8" },
  alertCard: { backgroundColor: colors.white, borderRadius: 15, padding: spacing.lg, borderWidth: 1, borderColor: "#F4C9CE", marginBottom: spacing.lg },
  alertHeader: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: spacing.sm },
  alertIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  alertTitle: { color: colors.charcoal, fontSize: 14, fontWeight: "800" },
  alertSub: { color: colors.muted, fontSize: 11, marginTop: 2 },
  stockRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: 11, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  stockName: { color: colors.ink, fontSize: 13, fontWeight: "700" },
  stockMeta: { color: colors.muted, fontSize: 11, marginTop: 3 },
  stockQty: { color: colors.charcoal, fontSize: 12, fontWeight: "800" },
  textAction: { flexDirection: "row", alignItems: "center", gap: 5, paddingVertical: 6, paddingLeft: 8 },
  textActionLabel: { color: colors.charcoal, fontSize: 12, fontWeight: "700" },
  inventorySummary: { backgroundColor: colors.white, borderRadius: 15, paddingHorizontal: spacing.lg, borderWidth: 1, borderColor: colors.line, marginBottom: spacing.lg },
  inventoryStat: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: spacing.md },
  inventoryIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  inventoryLabel: { color: colors.charcoal, fontSize: 13, fontWeight: "800" },
  inventoryHint: { color: colors.muted, fontSize: 11, marginTop: 2 },
  inventoryCount: { fontSize: 21, fontWeight: "800" },
  emptyInline: { color: colors.muted, fontSize: 12, paddingVertical: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  invoiceCard: { backgroundColor: colors.white, borderRadius: 15, borderWidth: 1, borderColor: colors.line, paddingHorizontal: spacing.md, marginBottom: spacing.lg },
  invoiceRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  lastInvoiceRow: { borderBottomWidth: 0 },
  invoiceIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.ivory, alignItems: "center", justifyContent: "center" },
  invoiceMain: { flex: 1, gap: 2 },
  invoiceNumber: { color: colors.charcoal, fontSize: 13, fontWeight: "800" },
  invoiceCustomer: { color: colors.ink, fontSize: 12 },
  invoiceMeta: { color: colors.muted, fontSize: 10 },
  invoiceAmountWrap: { alignItems: "flex-end", gap: 5 },
  invoiceAmount: { color: colors.charcoal, fontSize: 12, fontWeight: "800" },
  emptyState: { alignItems: "center", padding: spacing.xl, gap: spacing.sm },
  emptyIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: colors.ivory, alignItems: "center", justifyContent: "center" },
  emptyTitle: { color: colors.charcoal, fontSize: 15, fontWeight: "800" },
  emptyText: { color: colors.muted, fontSize: 12, lineHeight: 18, textAlign: "center" },
  emptyAction: { flexDirection: "row", alignItems: "center", gap: 6, padding: spacing.sm },
  emptyActionText: { color: colors.charcoal, fontSize: 12, fontWeight: "800" },
  slowStockCard: { backgroundColor: colors.white, borderRadius: 13, padding: spacing.lg, borderWidth: 1, borderColor: colors.line, marginBottom: spacing.lg },
  pressed: { opacity: 0.78 },
  loadingCard: { backgroundColor: colors.white, borderRadius: 15, borderWidth: 1, borderColor: colors.line, padding: spacing.xl, alignItems: "center", gap: spacing.md },
  loadingTitle: { color: colors.charcoal, fontSize: 16, fontWeight: "800" },
  loadingText: { color: colors.muted, fontSize: 13, textAlign: "center" },
  footer: { alignItems: "center", paddingVertical: spacing.xl, gap: 4 },
  footerText: { color: colors.stone, fontSize: 9, fontWeight: "800", letterSpacing: 2 },
  footerSub: { color: colors.muted, fontSize: 10 },
  body: { fontSize: 14, color: colors.ink, lineHeight: 21 },
});
