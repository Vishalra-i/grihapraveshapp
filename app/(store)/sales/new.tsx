import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Stack, useRouter } from "expo-router";
import { useAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { filterStock, formatQty, parseQuantity, parseQuantityOrZero, type StockRow } from "@/lib/inventory";
import {
  estimateLine,
  formatMoney,
  parseDiscount,
  parseDiscountAmount,
  parseRoundOff,
  PAYMENT_MODES,
  validateNewCustomer,
  type Customer,
  type PaymentMode,
} from "@/lib/sales";
import { colors, spacing } from "@/lib/theme";
import { Badge, Card, Field, Loader, Notice, PrimaryButton, Screen } from "@/components/ui";

type CustomerMode = "walkIn" | "existing" | "new";
type DraftLine = {
  item: StockRow;
  quantity: string;
  discountType: "percent" | "amount";
  discountValue: string;
};

type SalePayload = {
  customerId?: string;
  newCustomer?: { name: string; phone: string; address: string; creditLimit: number };
  customerName: string;
  deliveryAddress: string;
  roundOffMode: "none" | "auto" | "manual";
  roundOffAmount: number;
  paymentMode: PaymentMode;
  paidAmount?: number;
  placeOfSupplyState: string;
  note: string;
  lines: { itemId: string; quantity: number; discountType: "percent" | "amount"; discountValue: number }[];
};

export default function NewSaleScreen() {
  const router = useRouter();
  const { token, store } = useAuth();

  const [stock, setStock] = useState<StockRow[] | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [customerLoadError, setCustomerLoadError] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [approvalBusy, setApprovalBusy] = useState(false);
  const [approvalAvailable, setApprovalAvailable] = useState(false);

  const [itemSearch, setItemSearch] = useState("");
  const [customerSearch, setCustomerSearch] = useState("");
  const [lines, setLines] = useState<Record<string, DraftLine>>({});

  const [customerMode, setCustomerMode] = useState<CustomerMode>("walkIn");
  const [customerId, setCustomerId] = useState("");
  const [walkInName, setWalkInName] = useState("");
  const [newCustomerName, setNewCustomerName] = useState("");
  const [newCustomerPhone, setNewCustomerPhone] = useState("");
  const [newCustomerAddress, setNewCustomerAddress] = useState("");
  const [newCustomerCreditLimit, setNewCustomerCreditLimit] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [placeOfSupplyState, setPlaceOfSupplyState] = useState("");
  const [note, setNote] = useState("");

  const [paymentMode, setPaymentMode] = useState<PaymentMode>("cash");
  const [paidAmount, setPaidAmount] = useState("0");
  const [roundOffMode, setRoundOffMode] = useState<"none" | "auto" | "manual">("none");
  const [roundOffAmount, setRoundOffAmount] = useState("0");

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.allSettled([
      api<{ items: StockRow[] }>("/api/stock", { token }),
      api<{ customers: Customer[] }>("/api/customers", { token }),
    ]).then(([stockResult, customerResult]) => {
      if (!active) return;
      if (stockResult.status === "fulfilled") {
        setStock(stockResult.value.items);
      } else {
        setError(errorMessage(stockResult.reason));
      }
      if (customerResult.status === "fulfilled") {
        setCustomers(customerResult.value.customers);
        setCustomerLoadError("");
      } else {
        setCustomerLoadError(errorMessage(customerResult.reason));
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [token]);

  const visibleItems = useMemo(
    () => filterStock(stock ?? [], { search: itemSearch }),
    [stock, itemSearch],
  );

  const visibleCustomers = useMemo(() => {
    const term = customerSearch.trim().toLowerCase();
    if (!term) return customers.slice(0, 12);
    return customers.filter((customer) =>
      customer.name.toLowerCase().includes(term) || customer.phone.includes(term),
    ).slice(0, 20);
  }, [customers, customerSearch]);

  const selectedCustomer = customers.find((customer) => customer.id === customerId);
  const selectedLines = Object.values(lines);

  const estimatedSubtotal = selectedLines.reduce(
    (total, line) => total + estimateLine({
      quantity: Number(line.quantity) || 0,
      unitPrice: line.item.salePrice,
      discountType: line.discountType,
      discountValue: Number(line.discountValue) || 0,
    }),
    0,
  );
  const estimatedDiscount = selectedLines.reduce((total, line) => {
    const gross = (Number(line.quantity) || 0) * line.item.salePrice;
    return total + Math.max(0, gross - estimateLine({
      quantity: Number(line.quantity) || 0,
      unitPrice: line.item.salePrice,
      discountType: line.discountType,
      discountValue: Number(line.discountValue) || 0,
    }));
  }, 0);
  const hasShortages = selectedLines.some((line) => Number(line.quantity) > line.item.quantity);

  function toggleItem(item: StockRow) {
    setError("");
    setLines((previous) => {
      const next = { ...previous };
      if (next[item.itemId]) {
        delete next[item.itemId];
      } else {
        next[item.itemId] = {
          item,
          quantity: "1",
          discountType: "percent",
          discountValue: "0",
        };
      }
      return next;
    });
  }

  function updateLine(itemId: string, changes: Partial<Omit<DraftLine, "item">>) {
    setLines((previous) => ({
      ...previous,
      [itemId]: { ...previous[itemId]!, ...changes },
    }));
  }

  function chooseCustomer(customer: Customer) {
    setCustomerId(customer.id);
    setCustomerMode("existing");
    setDeliveryAddress((current) => current || customer.address || "");
    setPlaceOfSupplyState((current) => current || customer.stateCode || "");
    setCustomerSearch("");
    setError("");
  }

  function changeCustomerMode(mode: CustomerMode) {
    setCustomerMode(mode);
    setCustomerId("");
    setError("");
    if (mode === "walkIn") {
      setPlaceOfSupplyState("");
    }
  }

  function makePayload(): SalePayload | null {
    setError("");

    if (selectedLines.length === 0) {
      setError("Choose at least one item for this sale.");
      return null;
    }

    const payloadLines: SalePayload["lines"] = [];
    for (const line of selectedLines) {
      const quantity = parseQuantity(line.quantity);
      if (!quantity.ok) {
        setError(`${line.item.name}: ${quantity.error}`);
        return null;
      }

      const gross = quantity.value * line.item.salePrice;
      const discount = line.discountType === "amount"
        ? parseDiscountAmount(line.discountValue, gross, 100)
        : parseDiscount(line.discountValue, 100);
      if (!discount.ok) {
        setError(`${line.item.name}: ${discount.error}`);
        return null;
      }

      payloadLines.push({
        itemId: line.item.itemId,
        quantity: quantity.value,
        discountType: line.discountType,
        discountValue: discount.value,
      });
    }

    let customerFields: Pick<SalePayload, "customerId" | "newCustomer" | "customerName">;
    if (customerMode === "existing") {
      if (!selectedCustomer) {
        setError("Choose a saved customer, or select Walk-in customer.");
        return null;
      }
      customerFields = { customerId: selectedCustomer.id, customerName: "" };
    } else if (customerMode === "new") {
      const validation = validateNewCustomer(newCustomerName, newCustomerPhone);
      if (validation) {
        setError(validation);
        return null;
      }
      const creditLimit = parseQuantityOrZero(newCustomerCreditLimit);
      if (!creditLimit.ok) {
        setError("Enter a valid credit limit, or leave it blank.");
        return null;
      }
      customerFields = {
        newCustomer: {
          name: newCustomerName.trim(),
          phone: newCustomerPhone.trim(),
          address: newCustomerAddress.trim(),
          creditLimit: creditLimit.value,
        },
        customerName: "",
      };
    } else {
      customerFields = { customerName: walkInName.trim() };
    }

    if (paymentMode === "credit" && customerMode === "walkIn") {
      setError("Credit sales need a saved customer. Choose an existing customer or add a new one.");
      return null;
    }

    if (placeOfSupplyState.trim() && !/^\d{2}$/.test(placeOfSupplyState.trim())) {
      setError("State code must contain exactly 2 digits.");
      return null;
    }

    let manualRoundOff = 0;
    if (roundOffMode === "manual") {
      const parsed = parseRoundOff(roundOffAmount);
      if (!parsed.ok) {
        setError(parsed.error);
        return null;
      }
      manualRoundOff = parsed.value;
    }

    let paid: number | undefined;
    if (paymentMode === "credit") {
      const parsed = parseQuantityOrZero(paidAmount);
      if (!parsed.ok) {
        setError("Enter a valid amount received.");
        return null;
      }
      paid = parsed.value;
    }

    return {
      ...customerFields,
      deliveryAddress: deliveryAddress.trim(),
      roundOffMode,
      roundOffAmount: manualRoundOff,
      paymentMode,
      paidAmount: paid,
      placeOfSupplyState: placeOfSupplyState.trim(),
      note: note.trim(),
      lines: payloadLines,
    };
  }

  async function createSale() {
    const payload = makePayload();
    if (!payload) return;
    setBusy(true);
    setApprovalAvailable(false);
    try {
      const result = await api<{ invoice: { id: string } }>("/api/invoices", {
        method: "POST",
        token,
        body: payload,
      });
      router.replace({ pathname: "/sales/[id]", params: { id: result.invoice.id, saved: "1" } });
    } catch (err) {
      const message = errorMessage(err);
      setError(message);
      if (message.toLowerCase().includes("not enough stock")) setApprovalAvailable(true);
    } finally {
      setBusy(false);
    }
  }

  async function requestApproval() {
    const payload = makePayload();
    if (!payload) return;
    setApprovalBusy(true);
    try {
      await api("/api/sale-approvals", {
        method: "POST",
        token,
        body: payload,
      });
      router.replace("/sales/requests");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setApprovalBusy(false);
    }
  }

  if (loading) return <Loader />;

  return (
    <Screen title="Create a sale" subtitle="Select products, add customer details and generate a professional invoice.">
      <Stack.Screen options={{ title: "New sale" }} />

      {error ? <Notice kind="error">{error}</Notice> : null}
      {customerLoadError ? <Notice kind="info">Customer list could not be loaded. You can still create a walk-in sale or add a customer here.</Notice> : null}

      <View style={styles.topCard}>
        <View style={styles.topIcon}><Ionicons name="receipt-outline" size={22} color={colors.white} /></View>
        <View style={{ flex: 1 }}>
          <Text style={styles.topEyebrow}>SALES WORKSPACE</Text>
          <Text style={styles.topTitle}>New customer invoice</Text>
          <Text style={styles.topCaption}>{store?.name ?? "Current store"} · {store?.gstEnabled ? "GST enabled" : "Standard billing"}</Text>
        </View>
        <Badge label="DRAFT" tone="info" />
      </View>

      <Card>
        <View style={styles.sectionHeader}>
          <View style={styles.sectionIcon}><Ionicons name="person-outline" size={17} color={colors.gold} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>Customer details</Text>
            <Text style={styles.sectionCaption}>Choose a saved customer or bill a walk-in customer.</Text>
          </View>
        </View>
        <View style={styles.modeRow}>
          <ModeChip label="Walk-in" active={customerMode === "walkIn"} onPress={() => changeCustomerMode("walkIn")} />
          <ModeChip label="Saved customer" active={customerMode === "existing"} onPress={() => changeCustomerMode("existing")} />
          <ModeChip label="New customer" active={customerMode === "new"} onPress={() => changeCustomerMode("new")} />
        </View>

        {customerMode === "walkIn" ? (
          <Field label="Customer name (optional)" value={walkInName} onChangeText={setWalkInName} placeholder="Walk-in customer" autoCapitalize="words" />
        ) : null}

        {customerMode === "existing" ? (
          <>
            {selectedCustomer ? (
              <View style={styles.selectedCustomer}>
                <View style={styles.selectedCustomerIcon}><Ionicons name="person" size={18} color={colors.gold} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.customerName}>{selectedCustomer.name}</Text>
                  <Text style={styles.metaText}>{selectedCustomer.phone || "No phone number"} · Balance {formatMoney(selectedCustomer.balance)}</Text>
                </View>
                <Badge label="SELECTED" tone="good" />
                <Pressable onPress={() => setCustomerId("")} accessibilityRole="button" accessibilityLabel="Change customer" style={styles.iconButton}>
                  <Ionicons name="close" size={17} color={colors.muted} />
                </Pressable>
              </View>
            ) : (
              <>
                <Field label="Search saved customers" value={customerSearch} onChangeText={setCustomerSearch} placeholder="Customer name or mobile number" />
                <View style={styles.customerResults}>
                  {visibleCustomers.map((customer) => (
                    <Pressable key={customer.id} onPress={() => chooseCustomer(customer)} style={styles.customerOption} accessibilityRole="button">
                      <View style={{ flex: 1 }}>
                        <Text style={styles.customerName}>{customer.name}</Text>
                        <Text style={styles.metaText}>{customer.phone || "No phone"} · Balance {formatMoney(customer.balance)}</Text>
                      </View>
                      <Ionicons name="chevron-forward" size={17} color={colors.stone} />
                    </Pressable>
                  ))}
                  {visibleCustomers.length === 0 ? <Text style={styles.emptyText}>No customers match this search.</Text> : null}
                </View>
              </>
            )}
          </>
        ) : null}

        {customerMode === "new" ? (
          <>
            <View style={styles.twoColumns}>
              <View style={styles.flexField}><Field label="Customer name" value={newCustomerName} onChangeText={setNewCustomerName} placeholder="Full name" autoCapitalize="words" /></View>
              <View style={styles.flexField}><Field label="Mobile number" value={newCustomerPhone} onChangeText={setNewCustomerPhone} placeholder="10-digit mobile" keyboardType="phone-pad" maxLength={10} /></View>
            </View>
            <Field label="Customer address" value={newCustomerAddress} onChangeText={setNewCustomerAddress} placeholder="Address (optional)" multiline />
            <Field label="Credit limit (₹)" value={newCustomerCreditLimit} onChangeText={setNewCustomerCreditLimit} placeholder="0 means no limit set" keyboardType="decimal-pad" />
          </>
        ) : null}

        <Field label="Delivery address (optional)" value={deliveryAddress} onChangeText={setDeliveryAddress} placeholder="Leave blank if customer collects the goods" multiline />
        <Field label="Place of supply state code (optional)" value={placeOfSupplyState} onChangeText={setPlaceOfSupplyState} placeholder="e.g. 22 for Chhattisgarh" keyboardType="number-pad" maxLength={2} />
      </Card>

      <Card>
        <View style={styles.sectionHeader}>
          <View style={styles.sectionIcon}><Ionicons name="cube-outline" size={17} color={colors.gold} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>Select items</Text>
            <Text style={styles.sectionCaption}>{selectedLines.length} item{selectedLines.length === 1 ? "" : "s"} added to this bill.</Text>
          </View>
          <Badge label={`${stock?.length ?? 0} AVAILABLE`} tone="neutral" />
        </View>
        <Field label="Search inventory" value={itemSearch} onChangeText={setItemSearch} placeholder="Search by item name, SKU or category" />

        <View style={styles.itemGrid}>
          {visibleItems.map((item) => {
            const picked = !!lines[item.itemId];
            return (
              <Pressable key={item.itemId} onPress={() => toggleItem(item)} accessibilityRole="checkbox" accessibilityState={{ checked: picked }} style={[styles.itemOption, picked && styles.itemOptionSelected]}>
                <View style={styles.itemOptionTop}>
                  <View style={styles.itemGlyph}><Ionicons name="cube-outline" size={17} color={colors.gold} /></View>
                  <Badge label={picked ? "ADDED" : item.isOutOfStock ? "OUT OF STOCK" : item.isLow ? "LOW STOCK" : "IN STOCK"} tone={picked ? "good" : item.isOutOfStock ? "bad" : item.isLow ? "warn" : "neutral"} />
                </View>
                <Text style={styles.itemName} numberOfLines={2}>{item.name}</Text>
                <Text style={styles.metaText}>{item.sku} · {item.category || "Uncategorised"}</Text>
                <View style={styles.itemOptionBottom}>
                  <Text style={styles.itemPrice}>{formatMoney(item.salePrice)}</Text>
                  <Text style={styles.stockText}>{formatQty(item.quantity)} {item.unit} in stock</Text>
                </View>
              </Pressable>
            );
          })}
          {visibleItems.length === 0 ? <Text style={styles.emptyText}>No inventory items found.</Text> : null}
        </View>
      </Card>

      {selectedLines.length > 0 ? (
        <Card>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionIcon}><Ionicons name="list-outline" size={17} color={colors.gold} /></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>Bill items</Text>
              <Text style={styles.sectionCaption}>Set quantities and optional line discounts.</Text>
            </View>
          </View>
          {selectedLines.map((line) => {
            const quantity = Number(line.quantity) || 0;
            const shortage = quantity > line.item.quantity;
            const estimated = estimateLine({
              quantity,
              unitPrice: line.item.salePrice,
              discountType: line.discountType,
              discountValue: Number(line.discountValue) || 0,
            });
            return (
              <View key={line.item.itemId} style={styles.billLine}>
                <View style={styles.billLineHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemName}>{line.item.name}</Text>
                    <Text style={styles.metaText}>{line.item.sku} · {formatMoney(line.item.salePrice)} per {line.item.unit}</Text>
                  </View>
                  <Text style={styles.lineEstimate}>{formatMoney(estimated)}</Text>
                  <Pressable onPress={() => toggleItem(line.item)} accessibilityRole="button" accessibilityLabel={`Remove ${line.item.name}`} style={styles.removeButton}>
                    <Ionicons name="trash-outline" size={17} color={colors.danger} />
                  </Pressable>
                </View>
                {shortage ? <Badge label={`Need ${formatQty(Math.max(0, quantity - line.item.quantity))} more ${line.item.unit}`} tone="bad" /> : null}
                <View style={styles.twoColumns}>
                  <View style={styles.flexField}>
                    <Field label={`Quantity (${line.item.unit})`} value={line.quantity} onChangeText={(value) => updateLine(line.item.itemId, { quantity: value })} keyboardType="decimal-pad" />
                  </View>
                  <View style={styles.flexField}>
                    <Field label={line.discountType === "percent" ? "Discount (%)" : "Discount (₹)"} value={line.discountValue} onChangeText={(value) => updateLine(line.item.itemId, { discountValue: value })} keyboardType="decimal-pad" />
                  </View>
                </View>
                <View style={styles.discountRow}>
                  <Text style={styles.discountHint}>Discount type</Text>
                  <ModeChip label="Percentage" active={line.discountType === "percent"} onPress={() => updateLine(line.item.itemId, { discountType: "percent", discountValue: "0" })} />
                  <ModeChip label="Fixed amount" active={line.discountType === "amount"} onPress={() => updateLine(line.item.itemId, { discountType: "amount", discountValue: "0" })} />
                </View>
              </View>
            );
          })}
          <View style={styles.estimateBox}>
            <View style={styles.summaryRow}><Text style={styles.summaryLabel}>Estimated discount</Text><Text style={styles.summaryValue}>{formatMoney(estimatedDiscount)}</Text></View>
            <View style={styles.summaryRow}><Text style={styles.summaryLabel}>Estimated subtotal</Text><Text style={styles.estimateValue}>{formatMoney(estimatedSubtotal)}</Text></View>
            <Text style={styles.estimateNote}>Estimate before GST. Final tax and invoice total are calculated by the server using store and item settings.</Text>
          </View>
        </Card>
      ) : null}

      <Card>
        <View style={styles.sectionHeader}>
          <View style={styles.sectionIcon}><Ionicons name="wallet-outline" size={17} color={colors.gold} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>Payment & adjustments</Text>
            <Text style={styles.sectionCaption}>Choose the payment method and invoice rounding.</Text>
          </View>
        </View>
        <Text style={styles.fieldLabel}>Payment method</Text>
        <View style={styles.modeRow}>
          {PAYMENT_MODES.map((mode) => (
            <ModeChip key={mode.value} label={mode.label} active={paymentMode === mode.value} onPress={() => setPaymentMode(mode.value)} />
          ))}
        </View>
        {paymentMode === "credit" ? (
          <Field label="Amount received now (₹)" value={paidAmount} onChangeText={setPaidAmount} keyboardType="decimal-pad" hint="Leave 0 for a fully credit sale. The remaining amount is added to the customer's balance." />
        ) : (
          <Notice kind="info">Cash, UPI and card sales are recorded as paid in full.</Notice>
        )}

        <Text style={styles.fieldLabel}>Round-off</Text>
        <View style={styles.modeRow}>
          <ModeChip label="No round-off" active={roundOffMode === "none"} onPress={() => setRoundOffMode("none")} />
          <ModeChip label="Nearest rupee" active={roundOffMode === "auto"} onPress={() => setRoundOffMode("auto")} />
          <ModeChip label="Manual" active={roundOffMode === "manual"} onPress={() => setRoundOffMode("manual")} />
        </View>
        {roundOffMode === "manual" ? <Field label="Manual round-off (₹)" value={roundOffAmount} onChangeText={setRoundOffAmount} keyboardType="decimal-pad" hint="Enter up to ₹10 either way, for example -0.40 or 0.60." /> : null}
        <Field label="Invoice note (optional)" value={note} onChangeText={setNote} placeholder="Add a note for this invoice" multiline />
      </Card>

      {hasShortages ? (
        <Notice kind="info">One or more selected quantities exceed current stock. You can send this sale for administrator approval instead of creating the invoice now.</Notice>
      ) : null}

      <View style={styles.actions}>
        <View style={styles.actionButton}>
          <PrimaryButton title="Create invoice" onPress={createSale} loading={busy} disabled={busy || approvalBusy || selectedLines.length === 0 || hasShortages} />
        </View>
        {hasShortages || approvalAvailable ? (
          <View style={styles.actionButton}>
            <PrimaryButton title="Request stock approval" variant="outline" onPress={requestApproval} loading={approvalBusy} disabled={busy || approvalBusy || selectedLines.length === 0} />
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

function ModeChip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: active }} style={[styles.modeChip, active && styles.modeChipActive]}>
      <Text style={[styles.modeChipText, active && styles.modeChipTextActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  topCard: { backgroundColor: colors.charcoal, borderRadius: 16, padding: spacing.lg, flexDirection: "row", alignItems: "center", gap: spacing.md, overflow: "hidden" },
  topIcon: { width: 42, height: 42, borderRadius: 12, backgroundColor: "#2B4162", alignItems: "center", justifyContent: "center" },
  topEyebrow: { color: "#BFD0E7", fontSize: 9, fontWeight: "900", letterSpacing: 1.3 },
  topTitle: { color: colors.white, fontSize: 17, fontWeight: "900", marginTop: 3 },
  topCaption: { color: "#CBD6E5", fontSize: 10, marginTop: 3 },
  sectionHeader: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: spacing.xs },
  sectionIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: "#EAF1FF", alignItems: "center", justifyContent: "center" },
  sectionTitle: { color: colors.charcoal, fontSize: 15, fontWeight: "900" },
  sectionCaption: { color: colors.muted, fontSize: 11, lineHeight: 16, marginTop: 2 },
  modeRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  modeChip: { paddingHorizontal: spacing.md, paddingVertical: 9, borderRadius: 999, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  modeChipActive: { backgroundColor: colors.charcoal, borderColor: colors.charcoal },
  modeChipText: { color: colors.muted, fontSize: 11, fontWeight: "800" },
  modeChipTextActive: { color: colors.white },
  fieldLabel: { color: colors.charcoal, fontSize: 13, fontWeight: "800", marginBottom: -spacing.xs },
  twoColumns: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  flexField: { flex: 1, minWidth: 180 },
  selectedCustomer: { flexDirection: "row", alignItems: "center", gap: spacing.sm, backgroundColor: "#F4F7FB", borderRadius: 12, padding: spacing.md, flexWrap: "wrap" },
  selectedCustomerIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: "#EAF1FF", alignItems: "center", justifyContent: "center" },
  customerName: { color: colors.charcoal, fontSize: 13, fontWeight: "900" },
  metaText: { color: colors.muted, fontSize: 10, lineHeight: 16, marginTop: 3 },
  iconButton: { padding: spacing.xs },
  customerResults: { borderWidth: 1, borderColor: colors.line, borderRadius: 12, overflow: "hidden" },
  customerOption: { flexDirection: "row", alignItems: "center", padding: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  emptyText: { color: colors.muted, fontSize: 12, padding: spacing.md },
  itemGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  itemOption: { flexBasis: "48%", flexGrow: 1, minWidth: 220, maxWidth: 520, padding: spacing.md, borderWidth: 1, borderColor: colors.line, borderRadius: 13, backgroundColor: colors.white, gap: spacing.xs },
  itemOptionSelected: { borderColor: colors.gold, backgroundColor: "#F4F7FF" },
  itemOptionTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.xs },
  itemGlyph: { width: 32, height: 32, borderRadius: 9, backgroundColor: "#EAF1FF", alignItems: "center", justifyContent: "center" },
  itemName: { color: colors.ink, fontSize: 13, fontWeight: "900", lineHeight: 19 },
  itemOptionBottom: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: spacing.xs, marginTop: spacing.xs },
  itemPrice: { color: colors.charcoal, fontSize: 14, fontWeight: "900" },
  stockText: { color: colors.muted, fontSize: 10 },
  billLine: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: spacing.md, gap: spacing.sm },
  billLineHeader: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  lineEstimate: { color: colors.charcoal, fontSize: 13, fontWeight: "900" },
  removeButton: { padding: spacing.xs },
  discountRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.sm },
  discountHint: { color: colors.muted, fontSize: 10, fontWeight: "700", marginRight: spacing.xs },
  estimateBox: { marginTop: spacing.md, padding: spacing.md, borderRadius: 12, backgroundColor: "#F4F7FB", gap: spacing.xs },
  summaryRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md },
  summaryLabel: { color: colors.muted, fontSize: 12 },
  summaryValue: { color: colors.ink, fontSize: 12, fontWeight: "800" },
  estimateValue: { color: colors.charcoal, fontSize: 18, fontWeight: "900" },
  estimateNote: { color: colors.muted, fontSize: 10, lineHeight: 15, marginTop: spacing.xs },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md, paddingBottom: spacing.lg },
  actionButton: { flex: 1, minWidth: 210 },
});
