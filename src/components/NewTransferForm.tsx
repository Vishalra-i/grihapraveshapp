import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { formatQty, parseQuantity, type DirectoryStore, type StockRow } from "@/lib/inventory";
import { colors, spacing } from "@/lib/theme";
import { Card, Field, Loader, Notice, PrimaryButton, Screen } from "./ui";

// Store manager requests a transfer out of their own store.
export function NewTransferForm() {
  const router = useRouter();
  const { token, user } = useAuth();
  const [destinations, setDestinations] = useState<DirectoryStore[]>([]);
  const [stock, setStock] = useState<StockRow[] | null>(null);
  const [toStoreId, setToStoreId] = useState("");
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [stores, mine] = await Promise.all([
          api<{ stores: DirectoryStore[] }>("/api/stores/directory", { token }),
          api<{ items: StockRow[] }>("/api/stock", { token }),
        ]);
        setDestinations(stores.stores.filter((s) => s.id !== user?.storeId));
        setStock(mine.items.filter((i) => i.quantity > 0));
      } catch (err) {
        setError(errorMessage(err));
      }
    })();
  }, [token, user?.storeId]);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (stock ?? []).filter((i) => !term || i.name.toLowerCase().includes(term) || i.sku.toLowerCase().includes(term));
  }, [stock, search]);

  async function submit() {
    setError("");
    if (!toStoreId) return setError("Choose the store to send stock to.");

    const lines: { itemId: string; quantity: number }[] = [];
    for (const [itemId, text] of Object.entries(quantities)) {
      if (!text.trim()) continue;
      const parsed = parseQuantity(text);
      if (!parsed.ok) return setError(parsed.error);
      lines.push({ itemId, quantity: parsed.value });
    }
    if (lines.length === 0) return setError("Enter a quantity for at least one item.");

    setSubmitting(true);
    try {
      const result = await api<{ transfer: { id: string } }>("/api/transfers", {
        method: "POST",
        token,
        body: { toStoreId, note: note.trim(), lines },
      });
      router.replace({ pathname: "/transfers/[id]", params: { id: result.transfer.id } });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  if (!stock) return error ? <Screen><Notice kind="error">{error}</Notice></Screen> : <Loader />;

  return (
    <Screen title="Request a transfer" subtitle="Stock stays in your store until the admin approves the transfer.">
      {error ? <Notice kind="error">{error}</Notice> : null}

      <Card>
        <Text style={styles.heading}>Send to</Text>
        {destinations.length === 0 ? <Text style={styles.muted}>No other active stores.</Text> : null}
        <View style={styles.destRow}>
          {destinations.map((s) => {
            const active = s.id === toStoreId;
            return (
              <Pressable key={s.id} onPress={() => setToStoreId(s.id)} accessibilityRole="radio" accessibilityState={{ selected: active }} style={[styles.dest, active ? styles.destActive : null]}>
                <Text style={[styles.destText, active ? { color: colors.ivory } : null]}>{s.name}</Text>
                <Text style={[styles.destCode, active ? { color: colors.gold } : null]}>{s.code}</Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Card>
        <Text style={styles.heading}>Items to send</Text>
        <Text style={styles.muted}>Type a quantity next to each item you want to send. Items with no stock are not shown.</Text>
        <Field label="Search items" value={search} onChangeText={setSearch} placeholder="Name or SKU" />
        {visible.map((item) => (
          <View key={item.itemId} style={styles.itemRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.itemName}>{item.name}</Text>
              <Text style={styles.muted}>{item.sku} · {formatQty(item.quantity)} {item.unit} available</Text>
            </View>
            <View style={{ width: 96 }}>
              <Field
                label=""
                value={quantities[item.itemId] ?? ""}
                onChangeText={(text) => setQuantities((prev) => ({ ...prev, [item.itemId]: text }))}
                keyboardType="decimal-pad"
                placeholder="0"
              />
            </View>
          </View>
        ))}
      </Card>

      <Card>
        <Field label="Note (optional)" value={note} onChangeText={setNote} autoCapitalize="sentences" multiline placeholder="Why the stock is needed" />
        <PrimaryButton title="Send request to admin" onPress={submit} loading={submitting} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: 15, fontWeight: "800", color: colors.charcoal },
  muted: { fontSize: 12, color: colors.muted, lineHeight: 18 },
  destRow: { gap: spacing.sm },
  dest: { borderWidth: 1, borderColor: colors.line, borderRadius: 11, padding: spacing.md, backgroundColor: colors.white, flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: spacing.sm },
  destActive: { backgroundColor: colors.charcoal, borderColor: colors.charcoal },
  destText: { fontSize: 15, fontWeight: "600", color: colors.charcoal },
  destCode: { fontSize: 12, fontWeight: "700", color: colors.muted },
  itemRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.md, paddingVertical: spacing.sm },
  itemName: { fontSize: 14, fontWeight: "700", color: colors.ink },
});
