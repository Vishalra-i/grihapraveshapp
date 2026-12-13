import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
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
    <Screen title={invoice.invoiceNo} subtitle={formatDateTime(invoice.createdAt)}>
      <Stack.Screen options={{ title: "Invoice" }} />
      {error ? <Notice kind="error">{error}</Notice> : null}
      {notice ? <Notice kind="success">{notice}</Notice> : null}
      {justSaved ? <Notice kind="success">Sale saved. Print the invoice now, or download it.</Notice> : null}

      {invoice.status === "active" ? (
        <Card>
          <PrimaryButton title="Print invoice" onPress={printInvoice} loading={printBusy} />
          <PrimaryButton title="Download or share PDF" variant="outline" onPress={downloadPdf} loading={pdfBusy} />
        </Card>
      ) : null}

      <Card>
        <View style={styles.head}>
          <Text style={styles.heading}>{invoice.customerName}</Text>
          {invoice.status === "cancelled" ? <Badge label={invoiceStatusLabel("cancelled")} tone="bad" /> : invoice.approvedOversell ? <Badge label="Approved beyond stock" tone="warn" /> : <Badge label={invoiceStatusLabel("active")} tone="good" />}
        </View>
        {invoice.customerPhone ? <Row label="Phone" value={invoice.customerPhone} /> : null}
        {invoice.customerGstin ? <Row label="GSTIN" value={invoice.customerGstin} /> : null}
        {invoice.deliveryAddress ? <Row label="Deliver to" value={invoice.deliveryAddress} /> : null}
        <Row label="Payment" value={paymentLabel(invoice.paymentMode)} />
        <Row label="Sold by" value={invoice.createdByEmail} />
        {invoice.status === "cancelled" ? <Row label="Cancelled because" value={invoice.cancelReason} /> : null}
      </Card>

      <Card>
        <Text style={styles.heading}>Items</Text>
        {invoice.lines.map((line) => (
          <View key={line.itemId + line.sku} style={styles.line}>
            <View style={{ flex: 1 }}>
              <Text style={styles.lineName}>{line.name}</Text>
              <Text style={styles.muted}>
                {formatQty(line.quantity)} {line.unit} × {formatMoney(line.unitPrice)}
                {line.discountAmount > 0 ? (line.discountType === "amount" ? ` less ${formatMoney(line.discountValue ?? line.discountAmount)}` : ` less ${line.discountPercent}%`) : ""}
              </Text>
              {invoice.gstEnabled ? <Text style={styles.muted}>GST {line.gstRate}%{line.hsnCode ? ` · HSN ${line.hsnCode}` : ""}</Text> : null}
            </View>
            <Text style={styles.amount}>{formatMoney(line.lineTotal)}</Text>
          </View>
        ))}
      </Card>

      <Card>
        <Row label="Subtotal" value={formatMoney(invoice.subtotal)} />
        {invoice.discountTotal > 0 ? <Row label="Discount" value={`- ${formatMoney(invoice.discountTotal)}`} /> : null}
        {invoice.gstEnabled && !invoice.isInterState ? (
          <>
            <Row label="CGST" value={formatMoney(invoice.cgstTotal)} />
            <Row label="SGST" value={formatMoney(invoice.sgstTotal)} />
          </>
        ) : null}
        {invoice.gstEnabled && invoice.isInterState ? <Row label="IGST" value={formatMoney(invoice.igstTotal)} /> : null}
        {invoice.roundOff && invoice.roundOff !== 0 ? <Row label="Round-off" value={`${invoice.roundOff > 0 ? "+" : ""}${formatMoney(invoice.roundOff)}`} /> : null}
        <View style={styles.grand}>
          <Text style={styles.grandLabel}>Total</Text>
          <Text style={styles.grandValue}>{formatMoney(invoice.grandTotal)}</Text>
        </View>
        <Row label="Paid" value={formatMoney(invoice.paidAmount)} />
        {invoice.dueAmount > 0 ? <Row label="Due (added to customer's balance)" value={formatMoney(invoice.dueAmount)} /> : null}
      </Card>

      {canCancel ? (
        <Card>
          <Text style={styles.heading}>Cancel this invoice</Text>
          <Text style={styles.muted}>Stock goes back to the shelf and any amount due is removed from the customer's balance.</Text>
          <Field label="Reason" value={reason} onChangeText={setReason} placeholder="e.g. Wrong item billed" autoCapitalize="sentences" />
          <PrimaryButton title="Cancel invoice" variant="danger" onPress={cancel} loading={busy} />
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.sm },
  heading: { fontSize: 16, fontWeight: "700", color: colors.charcoal, flexShrink: 1 },
  muted: { fontSize: 13, color: colors.muted, lineHeight: 19 },
  line: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md, paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  lineName: { fontSize: 15, fontWeight: "600", color: colors.ink },
  amount: { fontSize: 15, fontWeight: "700", color: colors.charcoal },
  grand: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, marginTop: spacing.xs },
  grandLabel: { fontSize: 16, fontWeight: "700", color: colors.charcoal },
  grandValue: { fontSize: 18, fontWeight: "700", color: colors.charcoal },
});
