import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { useAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { formatMoney } from "@/lib/sales";
import { parseQuantityOrZero } from "@/lib/inventory";
import { colors, spacing } from "@/lib/theme";
import { Badge, Card, Field, Notice, PrimaryButton, Row, Screen } from "@/components/ui";
import { Guard } from "@/components/Guard";

type Summary = {
  date: string; cashSales: number; upiSales: number; cardSales: number; creditSales: number; creditPaidNow: number;
  paymentsCash: number; paymentsUpi: number; paymentsCard: number; totalCollected: number; expectedCash: number;
  invoiceCount: number; cancelledCount: number; cashExpenses: number; expenses: number;
};

type Closing = {
  id: string; date: string; expectedCash: number; countedCash: number; difference: number; note: string;
  closedByEmail: string; closedAt: string;
};

function todayIst(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

// Day closing: today's totals by payment mode, and the cash counted in the drawer.
export default function DayClosingScreen() {
  return (
    <Guard allow={["storeManager", "superadmin"]}>
      <DayClosingBody />
    </Guard>
  );
}

function DayClosingBody() {
  const params = useLocalSearchParams<{ storeId?: string }>();
  const { token, user } = useAuth();
  const storeId = user?.role === "superadmin" ? params.storeId : undefined;
  const storeParam = storeId ? `storeId=${encodeURIComponent(storeId)}&` : "";

  const [date, setDate] = useState(todayIst());
  const [summary, setSummary] = useState<Summary | null>(null);
  const [closing, setClosing] = useState<Closing | null>(null);
  const [counted, setCounted] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return setError("Enter the date as YYYY-MM-DD.");
    try {
      const result = await api<{ summary: Summary; closing: Closing | null }>(`/api/day-closing?${storeParam}date=${date}`, { token });
      setSummary(result.summary);
      setClosing(result.closing);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [token, date, storeParam]);

  useEffect(() => {
    void load();
  }, [load]);

  async function save() {
    setError("");
    setNotice("");
    const parsed = parseQuantityOrZero(counted);
    if (!parsed.ok || counted.trim() === "") return setError("Enter the cash you counted in the drawer.");
    setBusy(true);
    try {
      const result = await api<{ closing: Closing }>("/api/day-closing", {
        method: "POST",
        token,
        body: { ...(storeId ? { storeId } : {}), date, countedCash: parsed.value, note: note.trim() },
      });
      setClosing(result.closing);
      setNotice("Day closed and saved.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const expected = summary?.expectedCash ?? 0;
  const difference = closing ? closing.difference : counted.trim() === "" ? null : Math.round(((Number(counted) || 0) - expected) * 100) / 100;

  return (
    <Screen title="Day closing" subtitle="Check the day's totals, count the cash in the drawer, and save.">
      <Stack.Screen options={{ title: "Day closing" }} />
      {error ? <Notice kind="error">{error}</Notice> : null}
      {notice ? <Notice kind="success">{notice}</Notice> : null}

      <Card>
        <Field label="Date (YYYY-MM-DD)" value={date} onChangeText={setDate} />
        <PrimaryButton title="Show this day" variant="outline" onPress={load} />
      </Card>

      {summary ? (
        <>
          <Card>
            <Text style={styles.heading}>Sales by payment</Text>
            <Row label="Cash sales" value={formatMoney(summary.cashSales)} />
            <Row label="UPI sales" value={formatMoney(summary.upiSales)} />
            <Row label="Card sales" value={formatMoney(summary.cardSales)} />
            <Row label="Credit sales (billed)" value={formatMoney(summary.creditSales)} />
            <Row label="Credit paid at sale" value={formatMoney(summary.creditPaidNow)} />
            <Text style={styles.heading}>Customer payments received</Text>
            <Row label="Cash" value={formatMoney(summary.paymentsCash)} />
            <Row label="UPI" value={formatMoney(summary.paymentsUpi)} />
            <Row label="Card" value={formatMoney(summary.paymentsCard)} />
            <View style={styles.totalBox}>
              <Text style={styles.heading}>Total collected</Text>
              <Text style={styles.heading}>{formatMoney(summary.totalCollected)}</Text>
            </View>
            <Text style={styles.muted}>{summary.invoiceCount} bills · {summary.cancelledCount} cancelled (not counted)</Text>
          </Card>

          <Card>
            <Text style={styles.heading}>Cash in the drawer</Text>
            <Row label="Cash sales" value={formatMoney(summary.cashSales)} />
            <Row label="Cash payments received from customers" value={formatMoney(summary.paymentsCash)} />
            <Row label="Less cash expenses paid today" value={`- ${formatMoney(summary.cashExpenses)}`} />
            <Row label="Expected cash" value={formatMoney(expected)} />

            {closing ? (
              <>
                <Row label="Counted" value={formatMoney(closing.countedCash)} />
                <View style={styles.totalBox}>
                  <Text style={styles.heading}>Difference</Text>
                  <Badge label={closing.difference === 0 ? "Matches" : `${closing.difference > 0 ? "+" : ""}${formatMoney(closing.difference)}`} tone={closing.difference === 0 ? "good" : "bad"} />
                </View>
                <Text style={styles.muted}>Closed by {closing.closedByEmail} on {formatDateTime(closing.closedAt)}{closing.note ? ` · ${closing.note}` : ""}</Text>
              </>
            ) : (
              <>
                <Field label="Cash counted (₹)" value={counted} onChangeText={setCounted} keyboardType="decimal-pad" />
                {difference !== null ? (
                  <View style={styles.totalBox}>
                    <Text style={styles.heading}>Difference</Text>
                    <Badge label={difference === 0 ? "Matches" : `${difference > 0 ? "+" : ""}${formatMoney(difference)}`} tone={difference === 0 ? "good" : "bad"} />
                  </View>
                ) : null}
                <Field label="Note (optional)" value={note} onChangeText={setNote} autoCapitalize="sentences" multiline hint="For example: short by ₹6, rechecked" />
                <PrimaryButton title="Save day closing" onPress={save} loading={busy} />
                <Text style={styles.muted}>A day can be closed once. Check the counts before saving.</Text>
              </>
            )}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: 16, fontWeight: "700", color: colors.charcoal, marginTop: spacing.xs },
  muted: { fontSize: 13, color: colors.muted, lineHeight: 19 },
  totalBox: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
});
