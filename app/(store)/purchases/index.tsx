import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Stack, useRouter } from "expo-router";
import { useAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { formatMoney, type Purchase } from "@/lib/sales";
import { colors, spacing } from "@/lib/theme";
import { Card, Notice, PrimaryButton, Screen } from "@/components/ui";

export default function PurchasesScreen() {
  const router = useRouter();
  const { token, user } = useAuth();
  const [purchases, setPurchases] = useState<Purchase[] | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const result = await api<{ purchases: Purchase[] }>("/api/purchases", { token });
      setPurchases(result.purchases);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const canRecord = user?.role === "storeManager" || user?.role === "superadmin";

  return (
    <Screen title="Purchases" subtitle="Goods received into this store. Each purchase adds stock.">
      <Stack.Screen options={{ title: "Purchases", headerShown: false }} />
      {error ? <Notice kind="error">{error}</Notice> : null}
      {canRecord ? <PrimaryButton title="Record a purchase" onPress={() => router.push("/purchases/new")} /> : null}
      <Pressable onPress={() => router.push("/purchases/requests")} accessibilityRole="button" style={styles.link}>
        <Text style={styles.linkText}>Purchase requests</Text>
      </Pressable>
      {purchases && purchases.length === 0 ? <Card><Text style={styles.muted}>No purchases recorded yet.</Text></Card> : null}

      {purchases?.map((p) => (
        <Pressable key={p.id} onPress={() => router.push({ pathname: "/purchases/[id]", params: { id: p.id } })} accessibilityRole="button" style={styles.item}>
          <View style={styles.head}>
            <Text style={styles.no}>{p.purchaseNo}</Text>
            <Text style={styles.amount}>{formatMoney(p.total)}</Text>
          </View>
          <Text style={styles.name}>{p.supplierName}{p.supplierInvoiceNo ? ` · ${p.supplierInvoiceNo}` : ""}</Text>
          <Text style={styles.muted}>{p.lines.length} item(s) · {formatDateTime(p.createdAt)}</Text>
        </Pressable>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  link: { alignItems: "center", paddingVertical: spacing.sm },
  linkText: { fontSize: 14, fontWeight: "700", color: colors.charcoal, textDecorationLine: "underline" },
  item: { backgroundColor: colors.white, padding: spacing.lg, borderRadius: 14, borderWidth: 1, borderColor: colors.line, gap: spacing.sm, shadowColor: colors.charcoal, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.03, shadowRadius: 7, elevation: 1 },
  head: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: spacing.sm },
  no: { fontSize: 14, fontWeight: "900", color: colors.charcoal },
  amount: { fontSize: 15, fontWeight: "900", color: colors.charcoal },
  name: { fontSize: 14, fontWeight: "700", color: colors.ink },
  muted: { fontSize: 12, lineHeight: 18, color: colors.muted },
});
