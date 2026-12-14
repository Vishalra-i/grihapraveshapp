import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { formatQty, transferTone, type DirectoryStore, type Transfer } from "@/lib/inventory";
import { colors, spacing } from "@/lib/theme";
import { Badge, Card, Field, Loader, Notice, PrimaryButton, Row, Screen } from "./ui";

// One transfer. Only the superadmin can approve or reject. The requesting store manager can cancel while pending.
export function TransferDetail({ id }: { id: string }) {
  const { token, user } = useAuth();
  const [transfer, setTransfer] = useState<Transfer | null>(null);
  const [directory, setDirectory] = useState<DirectoryStore[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<"approve" | "reject" | "cancel" | null>(null);

  const load = useCallback(async () => {
    try {
      const [result, stores] = await Promise.all([
        api<{ transfer: Transfer }>(`/api/transfers/${id}`, { token }),
        api<{ stores: DirectoryStore[] }>("/api/stores/directory", { token }),
      ]);
      setTransfer(result.transfer);
      setDirectory(stores.stores);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [id, token]);

  useEffect(() => {
    void load();
  }, [load]);

  const nameOf = (storeId: string) => {
    const store = directory.find((s) => s.id === storeId);
    return store ? `${store.name} (${store.code})` : "Another store";
  };

  async function act(action: "approve" | "reject" | "cancel") {
    setBusy(action);
    setError("");
    setNotice("");
    try {
      const body = action === "cancel" ? undefined : { note: note.trim() };
      const result = await api<{ transfer: Transfer }>(`/api/transfers/${id}/${action}`, { method: "POST", token, body: body ?? {} });
      setTransfer(result.transfer);
      setNotice(
        action === "approve"
          ? "Approved. Stock has moved between the stores."
          : action === "reject"
            ? "Rejected. No stock was moved."
            : "Transfer cancelled.",
      );
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  if (!transfer && !error) return <Loader />;
  if (!transfer) return <Screen><Notice kind="error">{error}</Notice></Screen>;

  const isSuperadmin = user?.role === "superadmin";
  const isPending = transfer.status === "pending";
  const canCancel = isPending && user?.role === "storeManager" && user.storeId === transfer.fromStoreId;

  return (
    <Screen title={transfer.transferNo} subtitle={nameOf(transfer.fromStoreId) + " → " + nameOf(transfer.toStoreId)}>
      {error ? <Notice kind="error">{error}</Notice> : null}
      {notice ? <Notice kind="success">{notice}</Notice> : null}

      <Card>
        <View style={styles.head}>
          <Text style={styles.heading}>Status</Text>
          <Badge label={transfer.status[0]!.toUpperCase() + transfer.status.slice(1)} tone={transferTone(transfer.status)} />
        </View>
        <Row label="Requested by" value={transfer.requestedByEmail} />
        <Row label="Requested on" value={formatDateTime(transfer.createdAt)} />
        {transfer.reviewedByEmail ? <Row label="Reviewed by" value={transfer.reviewedByEmail} /> : null}
        {transfer.reviewedAt ? <Row label="Reviewed on" value={formatDateTime(transfer.reviewedAt)} /> : null}
        {transfer.note ? <Row label="Note" value={transfer.note} /> : null}
        {transfer.reviewNote ? <Row label="Review note" value={transfer.reviewNote} /> : null}
      </Card>

      <Card>
        <Text style={styles.heading}>Items</Text>
        {transfer.lines.map((line) => (
          <View key={line.itemId} style={styles.line}>
            <View style={{ flex: 1 }}>
              <Text style={styles.lineName}>{line.name}</Text>
              <Text style={styles.muted}>{line.sku}</Text>
            </View>
            <Text style={styles.qty}>{formatQty(line.quantity)} {line.unit}</Text>
          </View>
        ))}
      </Card>

      {isPending && isSuperadmin ? (
        <Card>
          <Text style={styles.heading}>Review</Text>
          <Text style={styles.muted}>Approving moves the stock now. If the source store no longer has enough, nothing moves and the transfer stays pending.</Text>
          <Field label="Note (optional)" value={note} onChangeText={setNote} autoCapitalize="sentences" multiline />
          <PrimaryButton title="Approve and move stock" onPress={() => act("approve")} loading={busy === "approve"} />
          <PrimaryButton title="Reject" variant="danger" onPress={() => act("reject")} loading={busy === "reject"} />
        </Card>
      ) : null}

      {canCancel ? (
        <Card>
          <PrimaryButton title="Cancel this request" variant="outline" onPress={() => act("cancel")} loading={busy === "cancel"} />
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: spacing.sm },
  heading: { fontSize: 16, fontWeight: "700", color: colors.charcoal },
  muted: { fontSize: 13, color: colors.muted, lineHeight: 19 },
  line: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.md, paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  lineName: { fontSize: 14, fontWeight: "700", color: colors.ink },
  qty: { fontSize: 15, fontWeight: "700", color: colors.charcoal },
});
