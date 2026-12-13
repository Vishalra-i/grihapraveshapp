import { useEffect, useState } from "react";
import { StyleSheet, Text } from "react-native";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { formatQty } from "@/lib/inventory";
import { paymentLabel, type SaleRequest } from "@/lib/sales";
import { colors, spacing } from "@/lib/theme";
import { Card, Field, Loader, Notice, PrimaryButton, Row, Screen } from "@/components/ui";

export default function SaleApprovalScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { token } = useAuth();
  const [request, setRequest] = useState<SaleRequest | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null);

  useEffect(() => {
    api<{ request: SaleRequest }>(`/api/sale-approvals/${id}`, { token })
      .then((r) => setRequest(r.request))
      .catch((err) => setError(errorMessage(err)));
  }, [id, token]);

  async function decide(decision: "approve" | "reject") {
    setError("");
    setBusy(decision);
    try {
      if (decision === "approve") {
        const result = await api<{ invoice: { id: string } }>(`/api/sale-approvals/${id}/approve`, { method: "POST", token, body: { note: note.trim() } });
        router.replace({ pathname: "/sales/[id]", params: { id: result.invoice.id } });
      } else {
        const result = await api<{ request: SaleRequest }>(`/api/sale-approvals/${id}/reject`, { method: "POST", token, body: { note: note.trim() } });
        setRequest(result.request);
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  if (!request && !error) return <Loader />;
  if (!request) return <Screen><Notice kind="error">{error}</Notice></Screen>;

  const pending = request.status === "pending";

  return (
    <Screen title={request.customerName || "Walk-in customer"} subtitle={`Requested ${formatDateTime(request.createdAt)}`}>
      <Stack.Screen options={{ title: "Sale request" }} />
      {error ? <Notice kind="error">{error}</Notice> : null}

      <Card>
        <Row label="Status" value={request.status} />
        <Row label="Payment" value={paymentLabel(request.paymentMode)} />
        <Row label="Requested by" value={request.requestedByEmail} />
        {request.reviewedByEmail ? <Row label="Decided by" value={request.reviewedByEmail} /> : null}
        {request.reviewNote ? <Row label="Note" value={request.reviewNote} /> : null}
      </Card>

      <Card>
        <Text style={styles.heading}>Short of stock</Text>
        {request.shortages.map((s) => (
          <Text key={s.itemId} style={styles.body}>{s.name}: has {formatQty(s.available)} {s.unit}, sale needs {formatQty(s.needed)} {s.unit}</Text>
        ))}
      </Card>

      <Card>
        <Text style={styles.heading}>Items requested</Text>
        {request.lines.map((l) => (
          <Text key={l.itemId} style={styles.body}>{formatQty(l.quantity)} · discount {l.discountPercent}%</Text>
        ))}
      </Card>

      {pending ? (
        <Card>
          <Text style={styles.muted}>Approving creates the invoice now. Stock for these items goes below zero by the shortfall until stock is bought or counted.</Text>
          <Field label="Note (optional)" value={note} onChangeText={setNote} autoCapitalize="sentences" multiline />
          <PrimaryButton title="Approve and create invoice" onPress={() => decide("approve")} loading={busy === "approve"} />
          <PrimaryButton title="Reject" variant="danger" onPress={() => decide("reject")} loading={busy === "reject"} />
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: 16, fontWeight: "700", color: colors.charcoal },
  body: { fontSize: 14, color: colors.ink, lineHeight: 20 },
  muted: { fontSize: 13, color: colors.muted, lineHeight: 19 },
});
