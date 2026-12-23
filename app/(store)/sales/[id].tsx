import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Stack, useLocalSearchParams } from "expo-router";
import { useAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { formatMoney, invoiceStatusLabel, paymentLabel, type Invoice } from "@/lib/sales";
import { formatQty } from "@/lib/inventory";
import { colors, spacing } from "@/lib/theme";
import { Badge, Card, Field, Loader, Notice, PrimaryButton, Row, Screen } from "@/components/ui";
import { printPdf, saveFile } from "@/lib/download";

export default function InvoiceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { token, user } = useAuth();
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [printBusy, setPrintBusy] = useState(false);
  const { saved } = useLocalSearchParams<{ id: string; saved?: string }>();
  const justSaved = saved === "1";

  function pdfName(inv: Invoice) {
    return `${inv.invoiceNo.replace(/[^A-Za-z0-9-]/g, "_")}.pdf`;
  }

  async function printInvoice() {
    if (!invoice) return;
    setError("");
    setPrintBusy(true);
    try {
      await printPdf(`/api/invoices/${invoice.id}/pdf`, token, pdfName(invoice));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPrintBusy(false);
    }
  }

  async function downloadPdf() {
    if (!invoice) return;
    setError("");
    setPdfBusy(true);
    try {
      await saveFile(`/api/invoices/${invoice.id}/pdf`, token, pdfName(invoice), "application/pdf");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPdfBusy(false);
    }
  }

  const load = useCallback(async () => {
    try {
      const result = await api<{ invoice: Invoice }>(`/api/invoices/${id}`, { token });
      setInvoice(result.invoice);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [id, token]);

  useEffect(() => {
    void load();
  }, [load]);

  async function cancel() {
    setError("");
    setNotice("");
    if (reason.trim().length < 3) return setError("Give a reason for cancelling this invoice.");
    setBusy(true);
    try {
      const result = await api<{ invoice: Invoice }>(`/api/invoices/${id}/cancel`, { method: "POST", token, body: { reason: reason.trim() } });
      setInvoice(result.invoice);
      setNotice("Invoice cancelled. Stock has been returned to the shelf.");
      setReason("");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (!invoice && !error) return <Loader />;
  if (!invoice) return <Screen><Notice kind="error">{error}</Notice></Screen>;

  const canCancel = invoice.status === "active" && user?.role === "storeManager";

  return (
    <Screen title="Invoice details" subtitle={`${invoice.invoiceNo} · ${formatDateTime(invoice.createdAt)}`}>
      <Stack.Screen options={{ title: "Invoice" }} />
      {error ? <Notice kind="error">{error}</Notice> : null}
      {notice ? <Notice kind="success">{notice}</Notice> : null}
      {justSaved ? <Notice kind="success">Sale saved. Print the invoice now, or download it.</Notice> : null}

      <View style={styles.invoiceHero}>
        <View style={styles.invoiceHeroTop}>
          <View style={styles.heroIcon}><Ionicons name="receipt-outline" size={22} color={colors.gold} /></View>
          {invoice.status === "cancelled" ? <Badge label="CANCELLED" tone="bad" /> : invoice.approvedOversell ? <Badge label="STOCK OVERRIDE APPROVED" tone="warn" /> : <Badge label="ACTIVE INVOICE" tone="good" />}
        </View>
        <Text style={styles.heroAmount}>{formatMoney(invoice.grandTotal)}</Text>
        <Text style={styles.heroCaption}>Invoice total · {paymentLabel(invoice.paymentMode)}</Text>
        <View style={styles.heroMeta}>
          <View style={styles.heroMetaItem}>
            <Text style={styles.heroMetaLabel}>PAID</Text>
            <Text style={styles.heroMetaValue}>{formatMoney(invoice.paidAmount)}</Text>
          </View>
          <View style={styles.heroMetaDivider} />
          <View style={styles.heroMetaItem}>
            <Text style={styles.heroMetaLabel}>BALANCE DUE</Text>
            <Text style={[styles.heroMetaValue, invoice.dueAmount > 0 && { color: "#FFD58A" }]}>{formatMoney(invoice.dueAmount)}</Text>
          </View>
        </View>
      </View>

      {invoice.status === "active" ? (
        <View style={styles.actionCard}>
          <Text style={styles.sectionTitle}>Invoice actions</Text>
          <View style={styles.actionRow}>
            <View style={styles.actionButton}><PrimaryButton title="Print invoice" onPress={printInvoice} loading={printBusy} /></View>
            <View style={styles.actionButton}><PrimaryButton title="Download PDF" variant="outline" onPress={downloadPdf} loading={pdfBusy} /></View>
          </View>
        </View>
      ) : null}

      <Card>
        <View style={styles.sectionHead}>
          <View style={styles.sectionIcon}><Ionicons name="person-outline" size={17} color={colors.gold} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>Customer information</Text>
            <Text style={styles.sectionCaption}>Billing and delivery details</Text>
          </View>
        </View>
        <Text style={styles.customerName}>{invoice.customerName}</Text>
        {invoice.customerPhone ? <Row label="Phone" value={invoice.customerPhone} /> : null}
        {invoice.customerGstin ? <Row label="GSTIN" value={invoice.customerGstin} /> : null}
        {invoice.deliveryAddress ? <Row label="Deliver to" value={invoice.deliveryAddress} /> : null}
        <Row label="Payment mode" value={paymentLabel(invoice.paymentMode)} />
        <Row label="Created by" value={invoice.createdByEmail} />
        {invoice.status === "cancelled" ? <Row label="Cancellation reason" value={invoice.cancelReason} /> : null}
      </Card>

      <Card>
        <View style={styles.sectionHead}>
          <View style={styles.sectionIcon}><Ionicons name="cube-outline" size={17} color={colors.gold} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>Billed items</Text>
            <Text style={styles.sectionCaption}>{invoice.lines.length} line item{invoice.lines.length === 1 ? "" : "s"}</Text>
          </View>
          <Badge label={invoice.gstEnabled ? "GST INVOICE" : "NON-GST"} tone={invoice.gstEnabled ? "info" : "neutral"} />
        </View>
        {invoice.lines.map((line, index) => (
          <View key={line.itemId + line.sku} style={[styles.line, index === invoice.lines.length - 1 && styles.lastLine]}>
            <View style={styles.itemIndex}><Text style={styles.itemIndexText}>{String(index + 1).padStart(2, "0")}</Text></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.lineName}>{line.name}</Text>
              <Text style={styles.muted}>
                {formatQty(line.quantity)} {line.unit} × {formatMoney(line.unitPrice)}
                {line.discountAmount > 0 ? (line.discountType === "amount" ? ` · Discount ${formatMoney(line.discountValue ?? line.discountAmount)}` : ` · Discount ${line.discountPercent}%`) : ""}
              </Text>
              {invoice.gstEnabled ? <Text style={styles.itemTax}>GST {line.gstRate}%{line.hsnCode ? ` · HSN ${line.hsnCode}` : ""}</Text> : null}
            </View>
            <Text style={styles.amount}>{formatMoney(line.lineTotal)}</Text>
          </View>
        ))}
      </Card>

      <Card style={styles.totalsCard}>
        <View style={styles.sectionHead}>
          <View style={styles.sectionIcon}><Ionicons name="calculator-outline" size={17} color={colors.gold} /></View>
          <Text style={styles.sectionTitle}>Payment summary</Text>
        </View>
        {/* Subtotal is before discount: the sum of the line gross amounts. */}
        <Row label="Subtotal" value={formatMoney(invoice.lines.reduce((t, l) => t + l.grossAmount, 0))} />
        {invoice.discountTotal > 0 ? <Row label="Discount" value={`− ${formatMoney(invoice.discountTotal)}`} /> : null}
        {invoice.gstEnabled && !invoice.isInterState ? (
          <>
            <Row label="CGST" value={formatMoney(invoice.cgstTotal)} />
            <Row label="SGST" value={formatMoney(invoice.sgstTotal)} />
          </>
        ) : null}
        {invoice.gstEnabled && invoice.isInterState ? <Row label="IGST" value={formatMoney(invoice.igstTotal)} /> : null}
        {invoice.roundOff && invoice.roundOff !== 0 ? <Row label="Round-off" value={`${invoice.roundOff > 0 ? "+" : ""}${formatMoney(invoice.roundOff)}`} /> : null}
        <View style={styles.grand}>
          <View>
            <Text style={styles.grandLabel}>Grand total</Text>
            <Text style={styles.grandHint}>Including applicable taxes</Text>
          </View>
          <Text style={styles.grandValue}>{formatMoney(invoice.grandTotal)}</Text>
        </View>
        <Row label="Amount received" value={formatMoney(invoice.paidAmount)} />
        {invoice.dueAmount > 0 ? <View style={styles.dueRow}><Text style={styles.dueLabel}>Customer balance due</Text><Text style={styles.dueValue}>{formatMoney(invoice.dueAmount)}</Text></View> : null}
      </Card>

      {canCancel ? (
        <Card style={styles.cancelCard}>
          <View style={styles.sectionHead}>
            <View style={[styles.sectionIcon, { backgroundColor: colors.dangerBg }]}><Ionicons name="close-circle-outline" size={17} color={colors.danger} /></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>Cancel this invoice</Text>
              <Text style={styles.sectionCaption}>This action will reverse the stock and customer balance entries.</Text>
            </View>
            <Badge label="MANAGER" tone="neutral" />
          </View>
          <Field label="Cancellation reason" value={reason} onChangeText={setReason} placeholder="e.g. Wrong item billed" autoCapitalize="sentences" />
          <PrimaryButton title="Cancel invoice" variant="danger" onPress={cancel} loading={busy} />
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  invoiceHero: { backgroundColor: colors.charcoal, borderRadius: 18, padding: spacing.xl, gap: spacing.sm, overflow: "hidden" },
  invoiceHeroTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  heroIcon: { width: 42, height: 42, borderRadius: 12, backgroundColor: "#2B4162", alignItems: "center", justifyContent: "center" },
  heroAmount: { color: "#FFFFFF", fontSize: 31, fontWeight: "900", letterSpacing: -0.8, marginTop: spacing.md },
  heroCaption: { color: "#CFDAEA", fontSize: 12 },
  heroMeta: { flexDirection: "row", alignItems: "center", borderTopWidth: 1, borderTopColor: "#3B506E", marginTop: spacing.md, paddingTop: spacing.md, gap: spacing.lg },
  heroMetaItem: { flex: 1, gap: 4 },
  heroMetaLabel: { color: "#AFC0D8", fontSize: 9, fontWeight: "800", letterSpacing: 1 },
  heroMetaValue: { color: "#FFFFFF", fontSize: 14, fontWeight: "800" },
  heroMetaDivider: { width: 1, height: 32, backgroundColor: "#3B506E" },
  actionCard: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 15, padding: spacing.lg, gap: spacing.md },
  actionRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  actionButton: { flex: 1, minWidth: 150 },
  sectionHead: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: spacing.sm },
  sectionIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: "#EAF1FF", alignItems: "center", justifyContent: "center" },
  sectionTitle: { fontSize: 15, fontWeight: "900", color: colors.charcoal },
  sectionCaption: { color: colors.muted, fontSize: 11, lineHeight: 16, marginTop: 2 },
  customerName: { color: colors.ink, fontSize: 17, fontWeight: "900", marginBottom: spacing.xs },
  line: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm, paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  lastLine: { borderBottomWidth: 0, paddingBottom: 0 },
  itemIndex: { width: 30, height: 30, borderRadius: 9, backgroundColor: "#EAF1FF", alignItems: "center", justifyContent: "center" },
  itemIndexText: { color: colors.gold, fontSize: 10, fontWeight: "900" },
  lineName: { fontSize: 14, fontWeight: "800", color: colors.ink },
  muted: { fontSize: 12, color: colors.muted, lineHeight: 18, marginTop: 3 },
  itemTax: { color: colors.gold, fontSize: 10, fontWeight: "700", marginTop: 4 },
  amount: { fontSize: 14, fontWeight: "900", color: colors.charcoal },
  totalsCard: { gap: spacing.sm },
  grand: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.md, padding: spacing.md, backgroundColor: "#EAF1FF", borderRadius: 12, marginTop: spacing.sm },
  grandLabel: { fontSize: 14, fontWeight: "900", color: colors.charcoal },
  grandHint: { fontSize: 10, color: colors.muted, marginTop: 2 },
  grandValue: { fontSize: 20, fontWeight: "900", color: colors.charcoal },
  dueRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", backgroundColor: colors.warningBg, padding: spacing.md, borderRadius: 10, marginTop: spacing.xs },
  dueLabel: { color: colors.warning, fontSize: 12, fontWeight: "800" },
  dueValue: { color: colors.warning, fontSize: 14, fontWeight: "900" },
  cancelCard: { borderColor: "#F1C9CE" },
});
