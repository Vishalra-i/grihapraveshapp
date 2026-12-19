import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { useAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { formatMoney } from "@/lib/sales";
import type { MonthlyClosing } from "@/lib/expenses";
import { colors, spacing } from "@/lib/theme";
import { Card, Field, Notice, Row, Screen } from "@/components/ui";
import { Guard } from "@/components/Guard";

function thisMonth(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }).slice(0, 7);
}

// Month closing: sales and money collected, less expenses by category.
export default function MonthlyScreen() {
  return (
    <Guard allow={["storeManager", "associate", "superadmin"]}>
      <MonthlyBody />
    </Guard>
  );
}

function MonthlyBody() {
  const params = useLocalSearchParams<{ storeId?: string }>();
  const { token, user } = useAuth();
  const storeId = user?.role === "superadmin" ? params.storeId : undefined;
  const [month, setMonth] = useState(thisMonth());
  const [data, setData] = useState<MonthlyClosing | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!/^\d{4}-\d{2}$/.test(month)) return setError("Enter the month as YYYY-MM.");
    try {
      const query = [storeId ? `storeId=${encodeURIComponent(storeId)}` : "", `month=${month}`].filter(Boolean).join("&");
      setData(await api<MonthlyClosing>(`/api/reports/monthly?${query}`, { token }));
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [token, month, storeId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <Screen title="Monthly closing" subtitle="Sales and money collected for the month, less the expenses.">
      <Stack.Screen options={{ title: "Monthly closing" }} />
      {error ? <Notice kind="error">{error}</Notice> : null}
      <Card>
        <Field label="Month (YYYY-MM)" value={month} onChangeText={setMonth} onSubmitEditing={load} />
      </Card>

      {data ? (
        <>
          <Card>
            <Text style={styles.heading}>Sales</Text>
            <Row label="Cash" value={formatMoney(data.sales.cash)} />
            <Row label="UPI" value={formatMoney(data.sales.upi)} />
            <Row label="Card" value={formatMoney(data.sales.card)} />
            <Row label="Credit (billed)" value={formatMoney(data.sales.credit)} />
            <Text style={styles.muted}>{data.sales.bills} bills · {data.sales.cancelledBills} cancelled (not counted)</Text>
          </Card>

          <Card>
            <Text style={styles.heading}>Collected</Text>
            <Row label="Payments from customers" value={formatMoney(data.payments.cash + data.payments.upi + data.payments.card)} />
            <Row label="Total collected" value={formatMoney(data.collected)} />
          </Card>

          <Card>
            <Text style={styles.heading}>Expenses</Text>
            {Object.entries(data.expenses.byCategory).length === 0 ? <Text style={styles.muted}>No expenses this month.</Text> : null}
            {Object.entries(data.expenses.byCategory).map(([name, value]) => (
              <Row key={name} label={name} value={formatMoney(value)} />
            ))}
            <Row label="Total expenses" value={formatMoney(data.expenses.total)} />
          </Card>

          <Card>
            <Text style={styles.heading}>Result</Text>
            <Row label="Collected less expenses" value={formatMoney(data.netAfterExpenses)} />
            <Row label="Cash in drawer for the month" value={formatMoney(data.cashInDrawerForMonth)} />
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: 16, fontWeight: "700", color: colors.charcoal },
  muted: { fontSize: 13, color: colors.muted },
});
