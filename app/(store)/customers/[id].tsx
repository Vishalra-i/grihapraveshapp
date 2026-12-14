import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { formatMoney, paymentLabel, type CustomerDetail, type CustomerLedger } from "@/lib/sales";
import { parseQuantity } from "@/lib/inventory";
import { saveFile } from "@/lib/download";
import { Chips } from "@/components/Chips";
import { colors, spacing } from "@/lib/theme";
import { Card, Field, Loader, Notice, PrimaryButton, Row, Screen } from "@/components/ui";

const PAY_MODES = [
  { value: "cash" as const, label: "Cash" },
  { value: "upi" as const, label: "UPI" },
  { value: "card" as const, label: "Card" },
];

export default function CustomerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { token } = useAuth();
  const [detail, setDetail] = useState<CustomerDetail | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState<"cash" | "upi" | "card">("cash");
  const [busy, setBusy] = useState(false);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [pdfBusy, setPdfBusy] = useState(false);
  const [ledger, setLedger] = useState<CustomerLedger | null>(null);

  async function downloadStatement() {
    setError("");
    if (fromDate && !/^\d{4}-\d{2}-\d{2}$/.test(fromDate)) return setError("Enter the start date as YYYY-MM-DD, or leave it blank.");
    if (toDate && !/^\d{4}-\d{2}-\d{2}$/.test(toDate)) return setError("Enter the end date as YYYY-MM-DD, or leave it blank.");
    const query = new URLSearchParams({ format: "pdf" });
    if (fromDate) query.set("from", fromDate);
    if (toDate) query.set("to", toDate);
    setPdfBusy(true);
    try {
      await saveFile(`/api/customers/${id}/statement?${query.toString()}`, token, `statement-${(detail?.customer.name ?? "customer").replace(/[^A-Za-z0-9]+/g, "-")}.pdf`, "application/pdf");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPdfBusy(false);
    }
  }

  const load = useCallback(async () => {
    try {
      const [result, full] = await Promise.all([
        api<CustomerDetail>(`/api/customers/${id}`, { token }),
        api<CustomerLedger>(`/api/customers/${id}/ledger`, { token }),
      ]);
      setDetail(result);
      setLedger(full);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [id, token]);

  useEffect(() => {
    void load();
  }, [load]);

  async function receivePayment() {
    setError("");
    setNotice("");
    const parsed = parseQuantity(amount);
    if (!parsed.ok) return setError("Enter the amount received.");
    setBusy(true);
    try {
      const result = await api<{ reference: string; balance: number }>(`/api/customers/${id}/payments`, {
        method: "POST", token, body: { amount: parsed.value, mode },
      });
      setNotice(`Payment recorded (${result.reference}). Balance now ${formatMoney(result.balance)}.`);
      setAmount("");
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (!detail && !error) return <Loader />;
  if (!detail) return <Screen><Notice kind="error">{error}</Notice></Screen>;

  const c = detail.customer;

  return (
    <Screen title={c.name} subtitle={c.phone || "No phone number"}>
      <Stack.Screen options={{ title: "Customer" }} />
      {error ? <Notice kind="error">{error}</Notice> : null}
      {notice ? <Notice kind="success">{notice}</Notice> : null}

      <Card>
        <Row label="Owes now" value={formatMoney(c.balance)} />
        <Row label="Credit limit" value={c.creditLimit > 0 ? formatMoney(c.creditLimit) : "No limit set"} />
        <Row label="Cash purchases" value={formatMoney(detail.cashPurchases)} />
        <Row label="Credit purchases" value={formatMoney(detail.creditPurchases)} />
        {c.gstin ? <Row label="GSTIN" value={c.gstin} /> : null}
        {c.address ? <Row label="Address" value={c.address} /> : null}
      </Card>

      {c.balance > 0 ? (
        <Card>
          <Text style={styles.heading}>Receive a payment</Text>
          <Chips options={PAY_MODES} value={mode} onChange={setMode} />
          <Field label="Amount received (₹)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" hint={`Cannot be more than ${formatMoney(c.balance)}`} />
          <PrimaryButton title="Record payment" onPress={receivePayment} loading={busy} />
        </Card>
      ) : null}

      <Card>
        <Text style={styles.heading}>Statement of account</Text>
        <Text style={styles.muted}>Shows each purchase with its items and date, payments, and the balance. Leave the dates blank for everything.</Text>
        <View style={styles.pair}>
          <View style={{ flex: 1 }}><Field label="From (YYYY-MM-DD)" value={fromDate} onChangeText={setFromDate} /></View>
          <View style={{ flex: 1 }}><Field label="To (YYYY-MM-DD)" value={toDate} onChangeText={setToDate} /></View>
        </View>
        <PrimaryButton title="Download statement PDF" variant="outline" onPress={downloadStatement} loading={pdfBusy} />
      </Card>

      <Text style={styles.section}>Purchases</Text>
      {detail.invoices.length === 0 ? <Text style={styles.muted}>No purchases yet.</Text> : null}
      {detail.invoices.map((inv) => (
        <Pressable key={inv.id} onPress={() => router.push({ pathname: "/sales/[id]", params: { id: inv.id } })} accessibilityRole="button" style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.heading}>{inv.invoiceNo}</Text>
            <Text style={styles.muted}>{formatDateTime(inv.createdAt)} · {paymentLabel(inv.paymentMode)}{inv.status === "cancelled" ? " · cancelled" : ""}</Text>
          </View>
          <Text style={styles.amount}>{formatMoney(inv.grandTotal)}</Text>
        </Pressable>
      ))}

      <Text style={styles.section}>Full ledger</Text>
      <Text style={styles.muted}>Every bill (cash, UPI, card and credit), amounts received, cancellations and payments, in date order.</Text>
      {ledger && ledger.rows.length === 0 ? <Text style={styles.muted}>No transactions yet.</Text> : null}
      {ledger?.rows.map((r, i) => (
        <View key={`${r.reference}-${r.type}-${i}`} style={styles.ledgerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.heading}>
              {r.type === "sale" ? `Bill (${r.paymentMode.toUpperCase()})` : r.type === "received" ? "Received at sale" : r.type === "payment" ? "Payment received" : "Bill cancelled"}
              {r.reference ? ` · ${r.reference}` : ""}
            </Text>
            <Text style={styles.muted}>{formatDateTime(r.date)}</Text>
            {r.description ? <Text style={styles.muted} numberOfLines={2}>{r.description}</Text> : null}
          </View>
          <View style={{ alignItems: "flex-end" }}>
            {r.debit > 0 ? <Text style={styles.amount}>Billed {formatMoney(r.debit)}</Text> : null}
            {r.credit > 0 ? <Text style={[styles.amount, { color: colors.success }]}>Received {formatMoney(r.credit)}</Text> : null}
            <Text style={styles.muted}>Balance {formatMoney(r.balance)}</Text>
          </View>
        </View>
      ))}
      {ledger ? (
        <Card>
          <Row label="Total billed" value={formatMoney(ledger.totals.debit)} />
          <Row label="Total received" value={formatMoney(ledger.totals.credit)} />
          <Row label={ledger.closingBalance < 0 ? "Advance with the store" : "Owes now"} value={formatMoney(Math.abs(ledger.closingBalance))} />
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: 15, fontWeight: "800", color: colors.charcoal },
  section: { fontSize: 18, fontWeight: "700", color: colors.charcoal, marginTop: spacing.md },
  muted: { fontSize: 12, color: colors.muted, lineHeight: 18 },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.md, backgroundColor: colors.white, padding: spacing.md, borderRadius: 12, borderWidth: 1, borderColor: colors.line },
  amount: { fontSize: 15, fontWeight: "700", color: colors.charcoal },
  pair: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  ledgerRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "flex-start", gap: spacing.md, backgroundColor: colors.white, padding: spacing.md, borderRadius: 12, borderWidth: 1, borderColor: colors.line },
});
