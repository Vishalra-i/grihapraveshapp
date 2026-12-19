import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Stack } from "expo-router";
import { useAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { formatMoney } from "@/lib/sales";
import { parseQuantity } from "@/lib/inventory";
import { EXPENSE_CATEGORIES, type Expense, type ExpenseCategory } from "@/lib/expenses";
import { colors, spacing } from "@/lib/theme";
import { Card, Field, Notice, PrimaryButton, Screen, Row } from "@/components/ui";
import { Chips } from "@/components/Chips";
import { Guard } from "@/components/Guard";

const SOURCES = [
  { value: "cash" as const, label: "Cash (from drawer)" },
  { value: "upi" as const, label: "UPI" },
  { value: "card" as const, label: "Card" },
];

function todayIst(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

// Money the store paid out. Cash expenses reduce the day's drawer cash.
export default function ExpensesScreen() {
  return (
    <Guard allow={["storeManager", "associate"]}>
      <ExpensesBody />
    </Guard>
  );
}

function ExpensesBody() {
  const { token, user } = useAuth();
  const [date, setDate] = useState(todayIst());
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [category, setCategory] = useState<ExpenseCategory>("Transport");
  const [amount, setAmount] = useState("");
  const [paidTo, setPaidTo] = useState("");
  const [description, setDescription] = useState("");
  const [source, setSource] = useState<"cash" | "upi" | "card">("cash");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const result = await api<{ expenses: Expense[] }>(`/api/expenses?from=${date}&to=${date}`, { token });
      setExpenses(result.expenses);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [token, date]);

  useEffect(() => {
    void load();
  }, [load]);

  async function add() {
    setError("");
    setNotice("");
    const parsed = parseQuantity(amount);
    if (!parsed.ok) return setError("Enter the amount paid.");
    setBusy(true);
    try {
      await api("/api/expenses", {
        method: "POST",
        token,
        body: { date, category, amount: parsed.value, paidTo: paidTo.trim(), description: description.trim(), paymentMode: source },
      });
      setNotice("Expense saved.");
      setAmount("");
      setPaidTo("");
      setDescription("");
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setError("");
    try {
      await api(`/api/expenses/${id}`, { method: "DELETE", token });
      await load();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  const total = expenses.reduce((t, e) => t + e.amount, 0);
  const cashTotal = expenses.filter((e) => e.paymentMode === "cash").reduce((t, e) => t + e.amount, 0);

  return (
    <Screen title="Expenses" subtitle="Record what the store paid out today. Cash expenses come out of the drawer.">
      <Stack.Screen options={{ title: "Expenses" }} />
      {error ? <Notice kind="error">{error}</Notice> : null}
      {notice ? <Notice kind="success">{notice}</Notice> : null}

      <Card>
        <Field label="Date (YYYY-MM-DD)" value={date} onChangeText={setDate} />
        <Text style={styles.label}>What was it for?</Text>
        <Chips options={EXPENSE_CATEGORIES.map((c) => ({ value: c, label: c }))} value={category} onChange={setCategory} />
        <Field label="Amount (₹)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
        <Field label="Paid to" value={paidTo} onChangeText={setPaidTo} placeholder="e.g. Auto driver, Ramesh" autoCapitalize="words" />
        <Field label="Note (optional)" value={description} onChangeText={setDescription} autoCapitalize="sentences" multiline />
        <Text style={styles.label}>How was it paid?</Text>
        <Chips options={SOURCES} value={source} onChange={setSource} />
        <PrimaryButton title="Save expense" onPress={add} loading={busy} />
      </Card>

      <Card>
        <Text style={styles.heading}>Expenses on {date}</Text>
        <Row label="Total" value={formatMoney(total)} />
        <Row label="Paid in cash (from drawer)" value={formatMoney(cashTotal)} />
      </Card>

      {expenses.length === 0 ? <Text style={styles.muted}>No expenses for this day.</Text> : null}
      {expenses.map((e) => (
        <Card key={e.id}>
          <View style={styles.head}>
            <Text style={styles.heading}>{e.category}</Text>
            <Text style={styles.heading}>{formatMoney(e.amount)}</Text>
          </View>
          <Text style={styles.muted}>
            {e.paidTo || "No name"} · {e.paymentMode.toUpperCase()} · {e.addedByEmail} · {formatDateTime(e.createdAt)}
          </Text>
          {e.description ? <Text style={styles.body}>{e.description}</Text> : null}
          {user?.role === "storeManager" ? (
            <Pressable onPress={() => remove(e.id)} accessibilityRole="button">
              <Text style={styles.link}>Delete</Text>
            </Pressable>
          ) : null}
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 14, fontWeight: "600", color: colors.charcoal },
  heading: { fontSize: 16, fontWeight: "700", color: colors.charcoal },
  body: { fontSize: 14, color: colors.ink },
  muted: { fontSize: 13, color: colors.muted },
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  link: { fontSize: 14, fontWeight: "700", color: colors.danger, textDecorationLine: "underline" },
});
