import { useCallback, useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { useAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { saveFile } from "@/lib/download";
import { formatMoney } from "@/lib/sales";
import { formatQty } from "@/lib/inventory";
import { colors, spacing } from "@/lib/theme";
import { Badge, Card, Field, Notice, PrimaryButton, Screen } from "@/components/ui";
import { Chips } from "@/components/Chips";
import { Guard } from "@/components/Guard";

type GroupBy = "day" | "item" | "category" | "payment" | "customer";

type SalesReport = {
  groupBy: GroupBy;
  rows: { key: string; label: string; invoices: number; quantity: number; gross: number; discount: number; tax: number; total: number; paid: number; due: number }[];
  totals: { invoices: number; discount: number; tax: number; total: number; paid: number; due: number; gross: number };
  cancelledInvoices: number;
  note: string;
};

type StockReport = {
  rows: { sku: string; name: string; unit: string; quantity: number; lowStockLevel: number; isLow: boolean; salePrice: number; saleValue: number }[];
  totals: { items: number; saleValue: number; lowStock: number; costValue?: number };
  canSeeCost: boolean;
};

const GROUPS = [
  { value: "day" as const, label: "By day" },
  { value: "item" as const, label: "By item" },
  { value: "category" as const, label: "By category" },
  { value: "payment" as const, label: "By payment" },
  { value: "customer" as const, label: "By customer" },
];

function daysAgo(days: number): string {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

// Sales and stock reports. Store staff see their own store; the superadmin opens it from a store page with ?storeId=.
export default function ReportsScreen() {
  return (
    <Guard allow={["storeManager", "associate", "superadmin"]}>
      <ReportsBody />
    </Guard>
  );
}

function ReportsBody() {
  const params = useLocalSearchParams<{ storeId?: string }>();
  const { token, user } = useAuth();
  const storeId = user?.role === "superadmin" ? params.storeId : undefined;
  const storeParam = storeId ? `storeId=${encodeURIComponent(storeId)}` : "";

  const [groupBy, setGroupBy] = useState<GroupBy>("day");
  const [from, setFrom] = useState(daysAgo(30));
  const [to, setTo] = useState(today());
  const [sales, setSales] = useState<SalesReport | null>(null);
  const [stock, setStock] = useState<StockReport | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const validDates = /^\d{4}-\d{2}-\d{2}$/.test(from) && /^\d{4}-\d{2}-\d{2}$/.test(to);

  const loadSales = useCallback(async () => {
    if (!validDates) return;
    const query = [storeParam, `groupBy=${groupBy}`, `from=${from}`, `to=${to}`].filter(Boolean).join("&");
    try {
      setSales(await api<SalesReport>(`/api/reports/sales?${query}`, { token }));
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [token, storeParam, groupBy, from, to, validDates]);

  const loadStock = useCallback(async () => {
    try {
      const query = storeParam ? `?${storeParam}` : "";
      setStock(await api<StockReport>(`/api/reports/stock${query}`, { token }));
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [token, storeParam]);

  useEffect(() => {
    void loadSales();
  }, [loadSales]);

  useEffect(() => {
    void loadStock();
  }, [loadStock]);

  async function download(kind: "sales" | "stock", format: "pdf" | "csv") {
    setError("");
    setBusy(`${kind}-${format}`);
    try {
      const parts = [storeParam, format === "pdf" || format === "csv" ? `format=${format}` : ""];
      if (kind === "sales") parts.push(`groupBy=${groupBy}`, `from=${from}`, `to=${to}`);
      const query = parts.filter(Boolean).join("&");
      const mime = format === "pdf" ? "application/pdf" : "text/csv";
      await saveFile(`/api/reports/${kind}?${query}`, token, `${kind}-report-${today()}.${format}`, mime);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  const byName = groupBy === "item" || groupBy === "category";

  return (
    <Screen title="Reports" subtitle="Sales and stock. Download as PDF for printing or CSV for Excel.">
      <Stack.Screen options={{ title: "Reports" }} />
      {error ? <Notice kind="error">{error}</Notice> : null}

      <Card>
        <Text style={styles.heading}>Sales report</Text>
        <Chips options={GROUPS} value={groupBy} onChange={setGroupBy} />
        <View style={styles.pair}>
          <View style={{ flex: 1 }}><Field label="From (YYYY-MM-DD)" value={from} onChangeText={setFrom} /></View>
          <View style={{ flex: 1 }}><Field label="To (YYYY-MM-DD)" value={to} onChangeText={setTo} /></View>
        </View>
        {!validDates ? <Text style={styles.muted}>Enter both dates as YYYY-MM-DD.</Text> : null}

        {sales ? (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator>
              <View style={styles.table}>
                <Row header cells={byName ? ["Name", "Qty", "Total"] : ["Name", "Bills", "Total", "Paid", "Due"]} />
                {sales.rows.map((r) => (
                  <Row key={r.key} cells={byName
                    ? [r.label, formatQty(r.quantity), formatMoney(r.total)]
                    : [r.label, String(r.invoices), formatMoney(r.total), formatMoney(r.paid), formatMoney(r.due)]} />
                ))}
                {sales.rows.length === 0 ? <Text style={styles.muted}>No sales in this period.</Text> : null}
                {sales.rows.length > 0 ? (
                  <Row bold cells={byName
                    ? ["Total", "", formatMoney(sales.totals.total)]
                    : ["Total", String(sales.totals.invoices), formatMoney(sales.totals.total), formatMoney(sales.totals.paid), formatMoney(sales.totals.due)]} />
                ) : null}
              </View>
            </ScrollView>
            <View style={styles.badges}>
              <Badge label={`Discounts ${formatMoney(sales.totals.discount)}`} tone="neutral" />
              <Badge label={`Tax ${formatMoney(sales.totals.tax)}`} tone="neutral" />
              {sales.cancelledInvoices > 0 ? <Badge label={`${sales.cancelledInvoices} cancelled excluded`} tone="warn" /> : null}
            </View>
            <Text style={styles.muted}>{sales.note}</Text>
          </>
        ) : null}

        <View style={styles.pair}>
          <View style={{ flex: 1 }}><PrimaryButton title="Sales PDF" variant="outline" onPress={() => download("sales", "pdf")} loading={busy === "sales-pdf"} /></View>
          <View style={{ flex: 1 }}><PrimaryButton title="Sales CSV" variant="outline" onPress={() => download("sales", "csv")} loading={busy === "sales-csv"} /></View>
        </View>
      </Card>

      <Card>
        <Text style={styles.heading}>Stock report</Text>
        {stock ? (
          <>
            <View style={styles.badges}>
              <Badge label={`${stock.totals.items} items`} tone="neutral" />
              <Badge label={`${stock.totals.lowStock} low`} tone={stock.totals.lowStock > 0 ? "warn" : "neutral"} />
              <Badge label={`Sale value ${formatMoney(stock.totals.saleValue)}`} tone="neutral" />
              {stock.canSeeCost && stock.totals.costValue !== undefined ? <Badge label={`Cost value ${formatMoney(stock.totals.costValue)}`} tone="neutral" /> : null}
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator>
              <View style={styles.table}>
                <Row header cells={["Item", "Qty", "Low at", "Sale value"]} />
                {stock.rows.map((r) => (
                  <Row key={r.sku} cells={[r.name, `${formatQty(r.quantity)} ${r.unit}${r.isLow ? " (low)" : ""}`, formatQty(r.lowStockLevel), formatMoney(r.saleValue)]} />
                ))}
              </View>
            </ScrollView>
            {!stock.canSeeCost ? <Text style={styles.muted}>Cost values are shown to the superadmin only.</Text> : null}
          </>
        ) : null}
        <View style={styles.pair}>
          <View style={{ flex: 1 }}><PrimaryButton title="Stock PDF" variant="outline" onPress={() => download("stock", "pdf")} loading={busy === "stock-pdf"} /></View>
          <View style={{ flex: 1 }}><PrimaryButton title="Stock CSV" variant="outline" onPress={() => download("stock", "csv")} loading={busy === "stock-csv"} /></View>
        </View>
      </Card>
    </Screen>
  );
}

function Row({ cells, header, bold }: { cells: string[]; header?: boolean; bold?: boolean }) {
  return (
    <View style={[styles.row, header ? styles.headerRow : null]}>
      {cells.map((c, i) => (
        <Text key={i} style={[styles.cell, i === 0 ? styles.firstCell : null, header || bold ? styles.bold : null]} numberOfLines={2}>{c}</Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: 16, fontWeight: "700", color: colors.charcoal },
  muted: { fontSize: 13, color: colors.muted, lineHeight: 19 },
  pair: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  table: { minWidth: 620, alignSelf: "stretch" },
  row: { flexDirection: "row", borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line, paddingVertical: spacing.xs },
  headerRow: { backgroundColor: "#EAF1FF", borderRadius: 8 },
  cell: { width: 110, fontSize: 12, color: colors.ink, paddingHorizontal: spacing.xs, lineHeight: 18 },
  firstCell: { width: 180, fontWeight: "700" },
  bold: { fontWeight: "700", color: colors.charcoal },
});
