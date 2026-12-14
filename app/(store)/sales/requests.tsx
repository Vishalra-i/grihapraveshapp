import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Stack, useRouter } from "expo-router";
import { useAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { formatQty } from "@/lib/inventory";
import { paymentLabel, type SaleRequest } from "@/lib/sales";
import { colors, spacing } from "@/lib/theme";
import { Badge, Card, Notice, PrimaryButton, Screen } from "@/components/ui";

const TONE: Record<SaleRequest["status"], "good" | "warn" | "bad" | "neutral"> = {
  pending: "warn", approved: "good", rejected: "bad", cancelled: "neutral",
};

export default function SaleRequestsScreen() {
  const { token } = useAuth();
  const router = useRouter();
  const [requests, setRequests] = useState<SaleRequest[] | null>(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const result = await api<{ requests: SaleRequest[] }>("/api/sale-approvals", { token });
      setRequests(result.requests);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  async function cancel(id: string) {
    setBusyId(id);
    try {
      await api(`/api/sale-approvals/${id}/cancel`, { method: "POST", token, body: {} });
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Screen title="Approval requests" subtitle="Sales that needed more stock than the store had. The admin decides.">
      <Stack.Screen options={{ title: "Approval requests" }} />
      {error ? <Notice kind="error">{error}</Notice> : null}
      {requests && requests.length === 0 ? <Card><Text style={styles.muted}>No requests yet.</Text></Card> : null}

      {requests?.map((r) => (
        <Card key={r.id}>
          <View style={styles.head}>
            <Text style={styles.heading}>{r.customerName || "Walk-in customer"}</Text>
            <Badge label={r.status[0]!.toUpperCase() + r.status.slice(1)} tone={TONE[r.status]} />
          </View>
          <Text style={styles.muted}>{paymentLabel(r.paymentMode)} · {r.lines.length} item(s) · {formatDateTime(r.createdAt)}</Text>
          {r.shortages.map((s) => (
            <Text key={s.name} style={styles.body}>{s.name}: had {formatQty(s.available)} {s.unit}, needed {formatQty(s.needed)} {s.unit}</Text>
          ))}
          {r.status === "approved" && r.invoiceId ? (
            <Pressable onPress={() => router.push({ pathname: "/sales/[id]", params: { id: r.invoiceId! } })} accessibilityRole="button">
              <Text style={styles.link}>View the invoice</Text>
            </Pressable>
          ) : null}
          {r.status === "rejected" && r.reviewNote ? <Text style={styles.body}>Admin: {r.reviewNote}</Text> : null}
          {r.status === "pending" ? (
            <PrimaryButton title="Withdraw request" variant="outline" onPress={() => cancel(r.id)} loading={busyId === r.id} />
          ) : null}
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: spacing.sm },
  heading: { fontSize: 15, lineHeight: 21, fontWeight: "800", color: colors.charcoal, flexShrink: 1 },
  body: { fontSize: 13, color: colors.ink, lineHeight: 19 },
  muted: { fontSize: 12, color: colors.muted, lineHeight: 18 },
  link: { fontSize: 14, fontWeight: "700", color: colors.charcoal, textDecorationLine: "underline" },
});
