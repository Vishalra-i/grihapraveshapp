import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { formatQty, ledgerLabel, parseQuantity, parseQuantityOrZero, type LedgerEntry, type StockRow } from "@/lib/inventory";
import { colors, spacing } from "@/lib/theme";
import { Badge, Card, Field, Loader, Notice, PrimaryButton, Row, Screen } from "./ui";

type Props = {
  itemId: string;
  // Superadmin viewing a store passes the store. Store staff leave it out.
  storeId?: string;
};

// Stock detail for one item in one store: quantity, low-stock level, adjustments and history.
export function ItemStockScreen({ itemId, storeId }: Props) {
  const { token, user } = useAuth();
  const isSuperadmin = user?.role === "superadmin";
  const canAdjust = user?.role === "storeManager" || isSuperadmin;
  const storeField = storeId ? { storeId } : {};

  const [row, setRow] = useState<StockRow | null>(null);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Adjustment form
  const [direction, setDirection] = useState<"add" | "remove">("add");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  // Low-stock level
  const [lowLevel, setLowLevel] = useState("");
  const [savingLow, setSavingLow] = useState(false);

  const load = useCallback(async () => {
    try {
      const query = storeId ? `?storeId=${encodeURIComponent(storeId)}` : "";
      const stock = await api<{ items: StockRow[] }>(`/api/stock${query}`, { token });
      const found = stock.items.find((i) => i.itemId === itemId) ?? null;
      setRow(found);
      if (found) setLowLevel(String(found.lowStockLevel));

      const ledgerQuery = `?itemId=${encodeURIComponent(itemId)}${storeId ? `&storeId=${encodeURIComponent(storeId)}` : ""}`;
      const history = await api<{ entries: LedgerEntry[] }>(`/api/stock/ledger${ledgerQuery}`, { token });
      setLedger(history.entries);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [token, itemId, storeId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function adjust() {
    setError("");
    setNotice("");
    const parsed = parseQuantity(amount, { allowNegative: false });
    if (!parsed.ok) return setError(parsed.error);
    if (reason.trim().length < 3) return setError("Give a reason, e.g. 'Counted on shelf' or 'Damaged in store'.");

    const change = direction === "add" ? parsed.value : -parsed.value;
    setSaving(true);
    try {
      const result = await api<{ quantity: number }>("/api/stock/adjust", {
        method: "POST",
        token,
        body: { itemId, change, reason: reason.trim(), ...storeField },
      });
      setNotice(`Stock updated. New quantity: ${formatQty(result.quantity)} ${row?.unit ?? ""}.`);
      setAmount("");
      setReason("");
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function saveLowLevel() {
    setError("");
    setNotice("");
    const parsed = parseQuantityOrZero(lowLevel);
    if (!parsed.ok) return setError(parsed.error);
    setSavingLow(true);
    try {
      await api(`/api/stock/${itemId}/low-level`, {
        method: "PATCH",
        token,
        body: { lowStockLevel: parsed.value, ...storeField },
      });
      setNotice("Low-stock level saved.");
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSavingLow(false);
    }
  }

  if (!row && !error) return <Loader />;
  if (!row) return <Screen><Notice kind="error">{error || "This item is not in the stock list."}</Notice></Screen>;

  return (
    <Screen title={row.name} subtitle={`${row.sku} · ${row.category}`}>
      {error ? <Notice kind="error">{error}</Notice> : null}
      {notice ? <Notice kind="success">{notice}</Notice> : null}

      <Card>
        <View style={styles.headRow}>
          <Text style={styles.qty}>{formatQty(row.quantity)} <Text style={styles.unit}>{row.unit}</Text></Text>
          {row.isOutOfStock ? <Badge label="Out of stock" tone="bad" /> : row.isLow ? <Badge label="Low stock" tone="warn" /> : <Badge label="In stock" tone="good" />}
        </View>
        <Row label="Sale price" value={`₹ ${row.salePrice}`} />
        {isSuperadmin && row.purchasePrice !== undefined ? <Row label="Purchase price" value={`₹ ${row.purchasePrice}`} /> : null}
        <Row label="Low-stock level" value={`${formatQty(row.lowStockLevel)} ${row.unit}`} />
      </Card>

      {canAdjust ? (
        <Card>
          <Text style={styles.heading}>Adjust stock</Text>
          <Text style={styles.muted}>Use this for counts, damage and returns. Stock cannot go below zero.</Text>
          <View style={styles.choiceRow}>
            <Choice label="Add stock" active={direction === "add"} onPress={() => setDirection("add")} />
            <Choice label="Remove stock" active={direction === "remove"} onPress={() => setDirection("remove")} />
          </View>
          <Field label={`Quantity (${row.unit})`} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
          <Field label="Reason" value={reason} onChangeText={setReason} placeholder="e.g. Counted on shelf" autoCapitalize="sentences" />
          <PrimaryButton title="Save adjustment" onPress={adjust} loading={saving} />

          <View style={styles.divider} />
          <Text style={styles.heading}>Low-stock alert level</Text>
          <Text style={styles.muted}>You are alerted when stock is at or below this quantity.</Text>
          <Field label={`Alert when at or below (${row.unit})`} value={lowLevel} onChangeText={setLowLevel} keyboardType="decimal-pad" />
          <PrimaryButton title="Save alert level" variant="outline" onPress={saveLowLevel} loading={savingLow} />
        </Card>
      ) : null}

      <Text style={styles.section}>History</Text>
      {ledger.length === 0 ? <Text style={styles.muted}>No movements yet.</Text> : null}
      {ledger.map((entry) => (
        <Card key={entry.id}>
          <View style={styles.headRow}>
            <Text style={styles.heading}>{ledgerLabel(entry.type)}</Text>
            <Text style={[styles.change, { color: entry.change < 0 ? colors.danger : colors.success }]}>
              {entry.change > 0 ? "+" : ""}{formatQty(entry.change)}
            </Text>
          </View>
          <Text style={styles.muted}>
            Balance {formatQty(entry.balanceAfter)} · {formatDateTime(entry.createdAt)}
            {entry.reference ? ` · ${entry.reference}` : ""}
          </Text>
          {entry.reason ? <Text style={styles.body}>{entry.reason}</Text> : null}
          {entry.actorEmail ? <Text style={styles.muted}>By {entry.actorEmail}</Text> : null}
        </Card>
      ))}
    </Screen>
  );
}

function Choice({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ selected: active }} style={[styles.choice, active ? styles.choiceActive : null]}>
      <Text style={[styles.choiceText, active ? { color: colors.ivory } : null]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  headRow: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: spacing.sm },
  qty: { fontSize: 26, fontWeight: "700", color: colors.charcoal },
  unit: { fontSize: 15, fontWeight: "500", color: colors.muted },
  heading: { fontSize: 16, fontWeight: "700", color: colors.charcoal },
  section: { fontSize: 18, fontWeight: "700", color: colors.charcoal, marginTop: spacing.md },
  muted: { fontSize: 13, color: colors.muted, lineHeight: 19 },
  body: { fontSize: 14, color: colors.ink, lineHeight: 20 },
  change: { fontSize: 18, fontWeight: "700" },
  choiceRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  choice: { flex: 1, minWidth: 110, borderWidth: 1, borderColor: colors.line, paddingVertical: 11, alignItems: "center", borderRadius: 10, backgroundColor: colors.white },
  choiceActive: { backgroundColor: colors.charcoal, borderColor: colors.charcoal },
  choiceText: { fontSize: 12, fontWeight: "700", color: colors.charcoal },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line, marginVertical: spacing.sm },
});
