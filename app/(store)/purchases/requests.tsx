import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Stack } from "expo-router";
import { useAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { filterStock, formatQty, parseQuantity, type StockRow } from "@/lib/inventory";
import { formatDateTime } from "@/lib/format";
import type { PurchaseRequest } from "@/lib/sales";
import { colors, spacing } from "@/lib/theme";
import { Badge, Card, Field, Notice, PrimaryButton, Screen } from "@/components/ui";

// Store managers ask for stock here. The admin orders it, and the manager closes the request when it arrives.
export default function PurchaseRequestsScreen() {
  const { token, user } = useAuth();
  const isManager = user?.role === "storeManager";
  const [requests, setRequests] = useState<PurchaseRequest[] | null>(null);
  const [stock, setStock] = useState<StockRow[]>([]);
  const [search, setSearch] = useState("");
  const [lines, setLines] = useState<Record<string, { item: StockRow; quantity: string }>>({});
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [list, items] = await Promise.all([
        api<{ requests: PurchaseRequest[] }>("/api/purchase-requests", { token }),
        api<{ items: StockRow[] }>("/api/stock", { token }),
      ]);
      setRequests(list.requests);
      setStock(items.items);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const visible = useMemo(() => filterStock(stock, { search }), [stock, search]);

  function toggle(row: StockRow) {
    setLines((prev) => {
      const next = { ...prev };
      if (next[row.itemId]) delete next[row.itemId];
      else next[row.itemId] = { item: row, quantity: "" };
      return next;
    });
  }

  async function submit() {
    setError("");
    setNotice("");
    const list = Object.values(lines);
    if (list.length === 0) return setError("Choose at least one item.");
    const payloadLines: { itemId: string; quantity: number }[] = [];
    for (const l of list) {
      const qty = parseQuantity(l.quantity);
      if (!qty.ok) return setError(`${l.item.name}: ${qty.error}`);
      payloadLines.push({ itemId: l.item.itemId, quantity: qty.value });
    }
    setBusy(true);
    try {
      await api("/api/purchase-requests", { method: "POST", token, body: { note: note.trim(), lines: payloadLines } });
      setNotice("Request sent to the admin.");
      setLines({});
      setNote("");
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function close(id: string) {
    setError("");
    try {
      await api(`/api/purchase-requests/${id}/close`, { method: "POST", token, body: {} });
      await load();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <Screen title="Purchase requests" subtitle="Ask for stock. Close a request once the goods have arrived.">
      <Stack.Screen options={{ title: "Purchase requests" }} />
      {error ? <Notice kind="error">{error}</Notice> : null}
      {notice ? <Notice kind="success">{notice}</Notice> : null}

      {isManager ? (
        <Card>
          <Text style={styles.heading}>New request</Text>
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
          {Object.values(lines).map((l) => (
            <Field key={l.item.itemId} label={`How many ${l.item.unit} of ${l.item.name}?`} value={l.quantity} onChangeText={(v) => setLines((p) => ({ ...p, [l.item.itemId]: { ...p[l.item.itemId]!, quantity: v } }))} keyboardType="decimal-pad" />
          ))}
          <Field label="Note (optional)" value={note} onChangeText={setNote} autoCapitalize="sentences" multiline />
          <PrimaryButton title="Send request" onPress={submit} loading={busy} />
        </Card>
      ) : null}

      {requests && requests.length === 0 ? <Card><Text style={styles.muted}>No requests yet.</Text></Card> : null}
      {requests?.map((r) => (
        <Card key={r.id}>
          <View style={styles.head}>
            <Text style={styles.heading}>{formatDateTime(r.createdAt)}</Text>
            <Badge label={r.status === "open" ? "Open" : "Closed"} tone={r.status === "open" ? "warn" : "good"} />
          </View>
          {r.lines.map((l) => (
            <Text key={l.itemId} style={styles.body}>{l.name}: {formatQty(l.quantity)} {l.unit}</Text>
          ))}
          {r.note ? <Text style={styles.muted}>{r.note}</Text> : null}
          <Text style={styles.muted}>By {r.requestedByEmail}</Text>
          {r.status === "open" && isManager ? <PrimaryButton title="Mark as received" variant="outline" onPress={() => close(r.id)} /> : null}
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: 16, fontWeight: "700", color: colors.charcoal },
  head: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: spacing.sm },
  body: { fontSize: 13, color: colors.ink, lineHeight: 19 },
  muted: { fontSize: 12, color: colors.muted, lineHeight: 18 },
  itemRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.md, paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  picked: { backgroundColor: colors.warningBg },
  itemName: { fontSize: 14, fontWeight: "700", color: colors.ink },
  tick: { fontSize: 18, fontWeight: "700", color: colors.charcoal, width: 24, textAlign: "center" },
});
