import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { useAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { filterStock, formatQty, stockTotals, type StockRow } from "@/lib/inventory";
import { formatMoney } from "@/lib/sales";
import { colors, spacing } from "@/lib/theme";
import { Badge, Card, Field, Notice, Loader, PrimaryButton } from "./ui";

const PAGE = 6;

// Stock for one store. Store staff omit storeId (their own store). The superadmin passes the store to view.
export function StockList({ storeId, onSelect, refreshKey = 0 }: {
  storeId?: string;
  onSelect: (row: StockRow) => void;
  refreshKey?: number;
}) {
  const { token } = useAuth();
  const [rows, setRows] = useState<StockRow[] | null>(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [lowOnly, setLowOnly] = useState(false);
  const [shown, setShown] = useState(PAGE);

  const load = useCallback(async () => {
    try {
      const query = storeId ? `?storeId=${encodeURIComponent(storeId)}` : "";
      const result = await api<{ items: StockRow[] }>(`/api/stock${query}`, { token });
      setRows(result.items);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [token, storeId]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const visible = useMemo(() => (rows ? filterStock(rows, { search, lowOnly }) : []), [rows, search, lowOnly]);
  const page = visible.slice(0, shown);

  // Back to the first page whenever the search or filter changes.
  useEffect(() => {
    setShown(PAGE);
  }, [search, lowOnly]);
  const lowCount = rows?.filter((r) => r.isLow).length ?? 0;

  if (rows === null && !error) return <Loader />;

  return (
    <View style={{ gap: spacing.md }}>
      {error ? <Notice kind="error">{error}</Notice> : null}

      <Field label="Search" value={search} onChangeText={setSearch} placeholder="Name, SKU or category" />

      <View style={styles.filterRow}>
        <Text style={styles.filterText}>Show only low stock ({lowCount})</Text>
        <Switch value={lowOnly} onValueChange={setLowOnly} trackColor={{ true: colors.gold, false: "#CFC8B9" }} />
      </View>

      {rows && rows.length > 0 ? (
        <Card>
          <Text style={styles.totalsTitle}>Stock totals (all items)</Text>
          <Text style={styles.muted}>{stockTotals(rows).items} items · {formatQty(stockTotals(rows).quantity)} boxes · {stockTotals(rows).lowCount} low</Text>
          <Text style={styles.totalsLine}>Sale value {formatMoney(stockTotals(rows).saleValue)}</Text>
          {stockTotals(rows).costValue !== null ? (
            <Text style={styles.totalsLine}>Purchase value {formatMoney(stockTotals(rows).costValue ?? 0)}</Text>
          ) : null}
        </Card>
      ) : null}

      {rows && visible.length === 0 ? (
        <Card>
          <Text style={styles.muted}>{rows.length === 0 ? "No items in the catalogue yet." : "No items match these filters."}</Text>
        </Card>
      ) : null}

      {page.map((row) => (
        <Pressable key={row.itemId} onPress={() => onSelect(row)} accessibilityRole="button" style={({ pressed }) => [styles.item, { opacity: pressed ? 0.85 : 1 }]}>
          <View style={styles.itemHead}>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{row.name}</Text>
              <Text style={styles.muted}>{row.sku} · {row.category}</Text>
            </View>
            <View style={{ alignItems: "flex-end", gap: 4 }}>
              <Text style={styles.qty}>{formatQty(row.quantity)} <Text style={styles.unit}>{row.unit}</Text></Text>
              {row.isOutOfStock ? <Badge label="Out of stock" tone="bad" /> : row.isLow ? <Badge label="Low" tone="warn" /> : null}
            </View>
          </View>
        </Pressable>
      ))}

      {visible.length > shown ? (
        <PrimaryButton title={`Show more (${visible.length - shown} left)`} variant="outline" onPress={() => setShown((n) => n + PAGE)} />
      ) : null}
      {visible.length > PAGE && shown > PAGE ? (
        <PrimaryButton title="Show less" variant="outline" onPress={() => setShown(PAGE)} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  totalsTitle: { fontSize: 15, fontWeight: "700", color: colors.charcoal },
  totalsLine: { fontSize: 16, fontWeight: "700", color: colors.charcoal },
  filterRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: spacing.xs },
  filterText: { fontSize: 14, color: colors.charcoal, fontWeight: "600" },
  item: { backgroundColor: colors.white, padding: spacing.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  itemHead: { flexDirection: "row", gap: spacing.md, alignItems: "flex-start" },
  name: { fontSize: 16, fontWeight: "700", color: colors.ink },
  muted: { fontSize: 13, color: colors.muted },
  qty: { fontSize: 18, fontWeight: "700", color: colors.charcoal },
  unit: { fontSize: 13, fontWeight: "500", color: colors.muted },
});
