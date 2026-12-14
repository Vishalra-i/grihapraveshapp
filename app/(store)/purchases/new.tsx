import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Stack, useRouter } from "expo-router";
import { useAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { filterStock, formatQty, parseQuantity, parseQuantityOrZero, type StockRow } from "@/lib/inventory";
import { formatMoney } from "@/lib/sales";
import { colors, spacing } from "@/lib/theme";
import { Card, Field, Loader, Notice, PrimaryButton, Screen } from "@/components/ui";

type Line = { item: StockRow; quantity: string; unitCost: string };

export default function NewPurchaseScreen() {
  const router = useRouter();
  const { token } = useAuth();
  const [stock, setStock] = useState<StockRow[] | null>(null);
  const [supplier, setSupplier] = useState("");
  const [supplierInvoice, setSupplierInvoice] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [search, setSearch] = useState("");
  const [lines, setLines] = useState<Record<string, Line>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ items: StockRow[] }>("/api/stock", { token })
      .then((r) => setStock(r.items))
      .catch((err) => setError(errorMessage(err)));
  }, [token]);

  const visible = useMemo(() => filterStock(stock ?? [], { search }), [stock, search]);
  const list = Object.values(lines);
  const total = list.reduce((t, l) => t + (Number(l.quantity) || 0) * (Number(l.unitCost) || 0), 0);

  function toggle(row: StockRow) {
    setLines((prev) => {
      const next = { ...prev };
      if (next[row.itemId]) delete next[row.itemId];
      else next[row.itemId] = { item: row, quantity: "", unitCost: row.purchasePrice !== undefined ? String(row.purchasePrice) : "" };
      return next;
    });
  }

  function update(itemId: string, field: "quantity" | "unitCost", value: string) {
    setLines((prev) => ({ ...prev, [itemId]: { ...prev[itemId]!, [field]: value } }));
  }

  async function save() {
    setError("");
    if (supplier.trim().length < 2) return setError("Enter the supplier's name.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return setError("Enter the date as YYYY-MM-DD.");
    if (list.length === 0) return setError("Add at least one item.");

    const payloadLines: { itemId: string; quantity: number; unitCost: number }[] = [];
    for (const l of list) {
      const qty = parseQuantity(l.quantity);
      if (!qty.ok) return setError(`${l.item.name}: ${qty.error}`);
      const cost = parseQuantityOrZero(l.unitCost);
      if (!cost.ok) return setError(`${l.item.name}: enter the cost per ${l.item.unit}.`);
      payloadLines.push({ itemId: l.item.itemId, quantity: qty.value, unitCost: cost.value });
    }

    setBusy(true);
    try {
      const result = await api<{ purchase: { id: string } }>("/api/purchases", {
        method: "POST", token,
        body: { supplierName: supplier.trim(), supplierInvoiceNo: supplierInvoice.trim(), purchaseDate: date, lines: payloadLines },
      });
      router.replace({ pathname: "/purchases/[id]", params: { id: result.purchase.id } });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (!stock && !error) return <Loader />;

  return (
    <Screen title="Record a purchase" subtitle="Enter what you received. Stock goes up as soon as you save.">
      <Stack.Screen options={{ title: "New purchase" }} />
      {error ? <Notice kind="error">{error}</Notice> : null}

      <Card>
        <Field label="Supplier name" value={supplier} onChangeText={setSupplier} autoCapitalize="words" />
        <Field label="Supplier's invoice number (optional)" value={supplierInvoice} onChangeText={setSupplierInvoice} autoCapitalize="characters" />
        <Field label="Date received (YYYY-MM-DD)" value={date} onChangeText={setDate} />
      </Card>

      <Card>
        <Text style={styles.heading}>Items received</Text>
        <Field label="Search items" value={search} onChangeText={setSearch} placeholder="Name or SKU" />
        {visible.map((row) => {
          const picked = !!lines[row.itemId];
          return (
            <Pressable key={row.itemId} onPress={() => toggle(row)} accessibilityRole="checkbox" accessibilityState={{ checked: picked }} style={[styles.itemRow, picked ? styles.picked : null]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemName}>{row.name}</Text>
                <Text style={styles.muted}>{row.sku} · {formatQty(row.quantity)} {row.unit} in stock</Text>
              </View>
              <Text style={styles.tick}>{picked ? "✓" : "+"}</Text>
            </Pressable>
          );
        })}
      </Card>

      {list.length > 0 ? (
        <Card>
          {list.map((l) => (
            <View key={l.item.itemId} style={styles.lineBlock}>
              <Text style={styles.itemName}>{l.item.name}</Text>
              <View style={styles.pair}>
                <View style={{ flex: 1 }}><Field label={`Quantity (${l.item.unit})`} value={l.quantity} onChangeText={(v) => update(l.item.itemId, "quantity", v)} keyboardType="decimal-pad" /></View>
                <View style={{ flex: 1 }}><Field label="Cost per unit (₹)" value={l.unitCost} onChangeText={(v) => update(l.item.itemId, "unitCost", v)} keyboardType="decimal-pad" /></View>
              </View>
            </View>
          ))}
          <Text style={styles.total}>Total {formatMoney(total)}</Text>
          <PrimaryButton title="Save purchase" onPress={save} loading={busy} />
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: 15, fontWeight: "900", color: colors.charcoal },
  itemRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.md, paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  picked: { backgroundColor: colors.warningBg, borderRadius: 10, paddingHorizontal: spacing.sm },
  itemName: { fontSize: 14, fontWeight: "800", color: colors.ink },
  muted: { fontSize: 12, color: colors.muted, lineHeight: 18 },
  tick: { fontSize: 18, fontWeight: "700", color: colors.charcoal, width: 24, textAlign: "center" },
  lineBlock: { gap: spacing.xs, paddingBottom: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  pair: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  total: { fontSize: 18, fontWeight: "900", color: colors.charcoal, backgroundColor: "#EAF1FF", borderRadius: 10, padding: spacing.md },
});
