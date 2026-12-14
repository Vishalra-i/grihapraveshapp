import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Stack, useRouter } from "expo-router";
import { useAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { formatMoney, type Customer } from "@/lib/sales";
import { colors, spacing } from "@/lib/theme";
import { Badge, Card, Field, Notice, PrimaryButton, Screen } from "@/components/ui";

export default function CustomersScreen() {
  const router = useRouter();
  const { token } = useAuth();
  const [customers, setCustomers] = useState<Customer[] | null>(null);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const query = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : "";
      const result = await api<{ customers: Customer[] }>(`/api/customers${query}`, { token });
      setCustomers(result.customers);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [token, search]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 250);
    return () => clearTimeout(t);
  }, [load]);

  return (
    <Screen title="Customers" subtitle="Each customer's cash and credit purchases, and what they owe.">
      <Stack.Screen options={{ title: "Customers" }} />
      <PrimaryButton title="Add a customer" onPress={() => router.push("/customers/new")} />
      <Field label="Search" value={search} onChangeText={setSearch} placeholder="Name or phone" />
      {error ? <Notice kind="error">{error}</Notice> : null}
      {customers && customers.length === 0 ? <Card><Text style={styles.muted}>No customers found.</Text></Card> : null}

      {customers?.map((c) => (
        <Pressable key={c.id} onPress={() => router.push({ pathname: "/customers/[id]", params: { id: c.id } })} accessibilityRole="button" style={styles.item}>
          <View style={styles.head}>
            <Text style={styles.name}>{c.name}</Text>
            {c.balance > 0 ? <Badge label={`Owes ${formatMoney(c.balance)}`} tone="warn" /> : null}
          </View>
          <Text style={styles.muted}>{c.phone || "No phone"}{c.gstin ? ` · GSTIN ${c.gstin}` : ""}</Text>
        </Pressable>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  item: { flexBasis: "47%", flexGrow: 1, minWidth: 250, backgroundColor: colors.white, padding: spacing.lg, borderRadius: 14, borderWidth: 1, borderColor: colors.line, gap: spacing.sm, shadowColor: colors.charcoal, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.035, shadowRadius: 7, elevation: 1 },
  head: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: spacing.sm },
  name: { fontSize: 15, lineHeight: 21, fontWeight: "800", color: colors.ink, flexShrink: 1 },
  muted: { fontSize: 12, lineHeight: 18, color: colors.muted },
});
