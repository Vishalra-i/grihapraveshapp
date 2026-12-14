import { useCallback, useEffect, useState } from "react";
import { Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { transferTone, type DirectoryStore, type Transfer, type TransferStatus } from "@/lib/inventory";
import { colors, spacing } from "@/lib/theme";
import { Badge, Card, Loader, Notice, Screen } from "./ui";
import { Chips } from "./Chips";

type Filter = "all" | TransferStatus;

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "cancelled", label: "Cancelled" },
];

// Transfers involving the user's store (or all, for the superadmin). Tap one to open it.
export function TransferList({ defaultFilter = "all", onOpen, headerAction }: {
  defaultFilter?: Filter;
  onOpen: (id: string) => void;
  headerAction?: React.ReactNode;
}) {
  const { token } = useAuth();
  const [filter, setFilter] = useState<Filter>(defaultFilter);
  const [transfers, setTransfers] = useState<Transfer[] | null>(null);
  const [directory, setDirectory] = useState<DirectoryStore[]>([]);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const query = filter === "all" ? "" : `?status=${filter}`;
      const [list, stores] = await Promise.all([
        api<{ transfers: Transfer[] }>(`/api/transfers${query}`, { token }),
        api<{ stores: DirectoryStore[] }>("/api/stores/directory", { token }),
      ]);
      setTransfers(list.transfers);
      setDirectory(stores.stores);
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

  const nameOf = (id: string) => directory.find((s) => s.id === id)?.name ?? "Another store";

  return (
    <Screen
      title="Transfers"
      subtitle="Stock sent between Griha Pravesh stores. Transfers are approved by the admin before stock moves."
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} tintColor={colors.charcoal} />}
    >
      {headerAction}
      <Chips options={FILTERS} value={filter} onChange={setFilter} />
      {error ? <Notice kind="error">{error}</Notice> : null}
      {transfers === null && !error ? <Loader /> : null}
      {transfers && transfers.length === 0 ? (
        <Card><Text style={styles.muted}>No transfers here yet.</Text></Card>
      ) : null}

      {transfers?.map((t) => (
        <Pressable key={t.id} onPress={() => onOpen(t.id)} accessibilityRole="button" style={({ pressed }) => [styles.item, { opacity: pressed ? 0.85 : 1 }]}>
          <View style={styles.head}>
            <Text style={styles.no}>{t.transferNo}</Text>
            <Badge label={t.status[0]!.toUpperCase() + t.status.slice(1)} tone={transferTone(t.status)} />
          </View>
          <Text style={styles.route}>{nameOf(t.fromStoreId)} → {nameOf(t.toStoreId)}</Text>
          <Text style={styles.muted}>{t.lines.length} item(s) · {formatDateTime(t.createdAt)}</Text>
        </Pressable>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  item: { backgroundColor: colors.white, padding: spacing.lg, borderRadius: 14, borderWidth: 1, borderColor: colors.line, gap: spacing.sm, shadowColor: colors.charcoal, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.03, shadowRadius: 7, elevation: 1 },
  head: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: spacing.sm },
  no: { fontSize: 14, fontWeight: "900", color: colors.charcoal },
  route: { fontSize: 14, color: colors.ink, fontWeight: "700" },
  muted: { fontSize: 12, color: colors.muted },
});
