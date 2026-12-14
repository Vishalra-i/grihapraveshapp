import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { useAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { formatQty } from "@/lib/inventory";
import { formatMoney, type Purchase } from "@/lib/sales";
import { colors, spacing } from "@/lib/theme";
import { Card, Loader, Notice, Row, Screen } from "@/components/ui";

export default function PurchaseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { token } = useAuth();
  const [purchase, setPurchase] = useState<Purchase | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ purchase: Purchase }>(`/api/purchases/${id}`, { token })
      .then((r) => setPurchase(r.purchase))
      .catch((err) => setError(errorMessage(err)));
  }, [id, token]);

  if (!purchase && !error) return <Loader />;
  if (!purchase) return <Screen><Notice kind="error">{error}</Notice></Screen>;

  return (
    <Screen title={purchase.purchaseNo} subtitle={purchase.supplierName}>
      <Stack.Screen options={{ title: "Purchase" }} />
      <Card>
        <Row label="Supplier" value={purchase.supplierName} />
        {purchase.supplierInvoiceNo ? <Row label="Supplier's invoice" value={purchase.supplierInvoiceNo} /> : null}
        <Row label="Date" value={purchase.purchaseDate.slice(0, 10)} />
        <Row label="Recorded by" value={purchase.createdByEmail} />
        <Row label="Recorded on" value={formatDateTime(purchase.createdAt)} />
      </Card>
      <Card>
        <Text style={styles.heading}>Items</Text>
        {purchase.lines.map((line) => (
          <View key={line.itemId} style={styles.line}>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{line.name}</Text>
              <Text style={styles.muted}>{formatQty(line.quantity)} {line.unit} × {formatMoney(line.unitCost)}</Text>
            </View>
            <Text style={styles.amount}>{formatMoney(line.lineTotal)}</Text>
          </View>
        ))}
        <View style={styles.total}>
          <Text style={styles.heading}>Total</Text>
          <Text style={styles.heading}>{formatMoney(purchase.total)}</Text>
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: 16, fontWeight: "700", color: colors.charcoal },
  line: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.md, paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  name: { fontSize: 14, fontWeight: "700", color: colors.ink },
  muted: { fontSize: 12, lineHeight: 18, color: colors.muted },
  amount: { fontSize: 14, fontWeight: "900", color: colors.charcoal },
  total: { flexDirection: "row", justifyContent: "space-between", paddingTop: spacing.md },
});
