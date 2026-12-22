import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { Stack, useRouter } from "expo-router";
import { useAuth } from "@/lib/auth";
import { api, errorMessage, ApiError } from "@/lib/api";
import { filterStock, formatQty, parseQuantity, type StockRow } from "@/lib/inventory";
import {
  boxPriceAfterDiscount, estimateSale, formatMoney, parseDiscount, parseDiscountAmount, parseRoundOff, PAYMENT_MODES, validateNewCustomer,
  type Customer, type DiscountType, type PaymentMode,
} from "@/lib/sales";
import { colors, spacing } from "@/lib/theme";
import { Card, ErrorPopup, Field, Loader, Notice, PrimaryButton, Screen } from "@/components/ui";
import { Chips } from "@/components/Chips";

type CartLine = { item: StockRow; quantity: string; discountType: DiscountType; discount: string };
type Shortage = { name: string; unit: string; available: number; needed: number };
type NewCustomer = { name: string; phone: string; address: string; creditLimit: string };
type Built = { ok: true; payload: Record<string, unknown> } | { ok: false; error: string };

const DISCOUNT_TYPES = [
  { value: "percent" as const, label: "%" },
  { value: "amount" as const, label: "₹ off" },
];

const ROUND_MODES = [
  { value: "none" as const, label: "None" },
  { value: "auto" as const, label: "Nearest ₹1" },
  { value: "manual" as const, label: "Enter amount" },
];

export default function NewSaleScreen() {
  const router = useRouter();
  const { token, user } = useAuth();
  const [stock, setStock] = useState<StockRow[] | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [maxDiscount, setMaxDiscount] = useState(0);
  const [priceIncludesGst, setPriceIncludesGst] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<Record<string, CartLine>>({});

  // One customer box: type a name or mobile number. Matches appear below it.
  const [customerText, setCustomerText] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [newCustomer, setNewCustomer] = useState<NewCustomer | null>(null);

  const [delivery, setDelivery] = useState(false);
  const [deliveryAddress, setDeliveryAddress] = useState("");

  const [roundMode, setRoundMode] = useState<"none" | "auto" | "manual">("none");
  const [roundText, setRoundText] = useState("");

  const [mode, setMode] = useState<PaymentMode>("cash");
  const [paidText, setPaidText] = useState("");

  const [error, setError] = useState("");
  const [shortages, setShortages] = useState<Shortage[]>([]);
  const [requestSent, setRequestSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [items, people, store] = await Promise.all([
          api<{ items: StockRow[] }>("/api/stock", { token }),
          api<{ customers: Customer[] }>("/api/customers", { token }),
          api<{ store: { maxDiscountPercent: number; priceIncludesGst: boolean } }>(`/api/stores/${user?.storeId}`, { token }),
        ]);
        setStock(items.items);
        setCustomers(people.customers);
        setMaxDiscount(store.store.maxDiscountPercent);
        setPriceIncludesGst(store.store.priceIncludesGst);
      } catch (err) {
        setLoadError(errorMessage(err));
      }
    })();
  }, [token, user?.storeId]);

  // Items are shown six at a time. Out-of-stock items are hidden unless the switch is on.
  const PAGE = 6;
  const [shown, setShown] = useState(PAGE);
  const [showOutOfStock, setShowOutOfStock] = useState(false);
  const allMatching = useMemo(
    () => filterStock(stock ?? [], { search }).filter((r) => showOutOfStock || r.quantity > 0),
    [stock, search, showOutOfStock],
  );
  const visibleStock = allMatching.slice(0, shown);

  useEffect(() => {
    setShown(PAGE);
  }, [search, showOutOfStock]);

  const term = customerText.trim().toLowerCase();
  const suggestions = useMemo(() => {
    if (term.length === 0 || customerId) return [];
    return customers
      .filter((c) => c.name.toLowerCase().includes(term) || (c.phone && c.phone.includes(term)))
      .slice(0, 8);
  }, [customers, term, customerId]);
  const exactMatch = customers.some((c) => c.name.toLowerCase() === term || (!!c.phone && c.phone === term));

  const selectedCustomer = customers.find((c) => c.id === customerId) ?? null;
  const hasCustomer = !!selectedCustomer || !!newCustomer;

  const lines = Object.values(cart);
  const estimateInput = lines.map((l) => ({
    quantity: Number(l.quantity) || 0,
    unitPrice: l.item.salePrice,
    discountType: l.discountType,
    discountValue: Number(l.discount) || 0,
  }));
  const manualRound = parseRoundOff(roundText);
  const estimate = estimateSale(estimateInput, roundMode, manualRound.ok ? manualRound.value : 0);

  function toggleItem(row: StockRow) {
    setCart((prev) => {
      const next = { ...prev };
      if (next[row.itemId]) delete next[row.itemId];
      else next[row.itemId] = { item: row, quantity: "1", discountType: "percent", discount: "" };
      return next;
    });
  }

  function updateLine(itemId: string, patch: Partial<CartLine>) {
    setCart((prev) => ({ ...prev, [itemId]: { ...prev[itemId]!, ...patch } }));
  }

  function chooseSaved(c: Customer) {
    setCustomerId(c.id);
    setNewCustomer(null);
    setCustomerText(c.name);
    if (delivery && !deliveryAddress && c.address) setDeliveryAddress(c.address);
  }

  function clearCustomer() {
    setCustomerId("");
    setNewCustomer(null);
    setCustomerText("");
  }

  function startNewCustomer() {
    const isPhone = /^\d+$/.test(customerText.trim());
    setCustomerId("");
    setNewCustomer({ name: isPhone ? "" : customerText.trim(), phone: isPhone ? customerText.trim() : "", address: "", creditLimit: "" });
  }

  function buildPayload(): Built {
    if (lines.length === 0) return { ok: false, error: "Add at least one item to the sale." };

    const payloadLines: { itemId: string; quantity: number; discountType: DiscountType; discountValue: number }[] = [];
    for (const line of lines) {
      const qty = parseQuantity(line.quantity);
      if (!qty.ok) return { ok: false, error: `${line.item.name}: ${qty.error}` };

      const gross = qty.value * line.item.salePrice;
      if (line.discountType === "percent") {
        const disc = parseDiscount(line.discount, maxDiscount);
        if (!disc.ok) return { ok: false, error: `${line.item.name}: ${disc.error}` };
        payloadLines.push({ itemId: line.item.itemId, quantity: qty.value, discountType: "percent", discountValue: disc.value });
      } else {
        const disc = parseDiscountAmount(line.discount, line.item.salePrice, maxDiscount);
        if (!disc.ok) return { ok: false, error: `${line.item.name}: ${disc.error}` };
        payloadLines.push({ itemId: line.item.itemId, quantity: qty.value, discountType: "amount", discountValue: disc.value });
      }
    }

    let roundOffAmount = 0;
    if (roundMode === "manual") {
      const r = parseRoundOff(roundText);
      if (!r.ok) return { ok: false, error: r.error };
      roundOffAmount = r.value;
    }

    if (mode === "credit" && !hasCustomer) {
      return { ok: false, error: "Credit sales need a customer. Type the customer's name or mobile number, then choose or add them." };
    }

    let paidAmount: number | undefined;
    if (mode === "credit") {
      if (paidText.trim() === "") paidAmount = 0;
      else {
        const n = Number(paidText);
        if (Number.isNaN(n) || n < 0) return { ok: false, error: "Enter a valid amount paid now." };
        paidAmount = n;
      }
    }

    const payload: Record<string, unknown> = {
      paymentMode: mode,
      roundOffMode: roundMode,
      roundOffAmount,
      deliveryAddress: delivery ? deliveryAddress.trim() : "",
      lines: payloadLines,
    };

    if (selectedCustomer) {
      payload.customerId = selectedCustomer.id;
    } else if (newCustomer) {
      const problem = validateNewCustomer(newCustomer.name, newCustomer.phone);
      if (problem) return { ok: false, error: problem };
      const limit = newCustomer.creditLimit.trim() === "" ? 0 : Number(newCustomer.creditLimit);
      if (Number.isNaN(limit) || limit < 0) return { ok: false, error: "Enter the credit limit as a number, or leave it blank." };
      payload.newCustomer = {
        name: newCustomer.name.trim(),
        phone: newCustomer.phone.trim(),
        address: newCustomer.address.trim(),
        creditLimit: limit,
      };
    } else {
      payload.customerName = customerText.trim();
    }
    if (delivery && !deliveryAddress.trim()) return { ok: false, error: "Enter the delivery address, or turn off delivery." };
    if (paidAmount !== undefined) payload.paidAmount = paidAmount;
    return { ok: true, payload };
  }

  async function submit() {
    setError("");
    setShortages([]);
    setRequestSent(false);
    const built = buildPayload();
    if (!built.ok) return setError(built.error);

    setSubmitting(true);
    try {
      const result = await api<{ invoice: { id: string } }>("/api/invoices", { method: "POST", token, body: built.payload });
      router.replace({ pathname: "/sales/[id]", params: { id: result.invoice.id, saved: "1" } });
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        const details = (err as ApiError & { details?: { shortages?: Shortage[] } }).details;
        if (details?.shortages) setShortages(details.shortages);
      }
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function askForApproval() {
    setError("");
    const built = buildPayload();
    if (!built.ok) return setError(built.error);
    setSubmitting(true);
    try {
      await api("/api/sale-approvals", { method: "POST", token, body: built.payload });
      setRequestSent(true);
      setCart({});
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  if (loadError) return <Screen><Notice kind="error">{loadError}</Notice></Screen>;
  if (!stock) return <Loader />;

  return (
    <Screen title="New sale" subtitle={priceIncludesGst ? "Prices include GST." : "GST is added on top of the prices."}>
      <Stack.Screen options={{ title: "New sale" }} />
      <ErrorPopup message={error} onClose={() => setError("")} />
      {shortages.length > 0 ? (
        <Card>
          <Text style={styles.heading}>Not enough stock</Text>
          {shortages.map((s) => (
            <Text key={s.name} style={styles.body}>{s.name}: have {formatQty(s.available)} {s.unit}, need {formatQty(s.needed)} {s.unit}</Text>
          ))}
          <Text style={styles.muted}>Send this sale to the admin for approval. Stock moves only if the admin approves.</Text>
          <PrimaryButton title="Send to admin for approval" variant="outline" onPress={askForApproval} loading={submitting} />
        </Card>
      ) : null}
      {requestSent ? <Notice kind="success">Sent to the admin. You will see the decision under Approval requests.</Notice> : null}

      <Card>
        <Text style={styles.heading}>1. Customer</Text>
        {selectedCustomer ? (
          <View style={styles.selected}>
            <Text style={styles.itemName}>{selectedCustomer.name}{selectedCustomer.phone ? ` · ${selectedCustomer.phone}` : ""}</Text>
            <Text style={styles.muted}>Owes {formatMoney(selectedCustomer.balance)} · limit {formatMoney(selectedCustomer.creditLimit)}</Text>
            {selectedCustomer.address ? <Text style={styles.muted}>{selectedCustomer.address}</Text> : null}
            <Pressable onPress={clearCustomer} accessibilityRole="button"><Text style={styles.link}>Change customer</Text></Pressable>
          </View>
        ) : newCustomer ? (
          <View style={styles.selected}>
            <Text style={styles.muted}>New customer. They are saved with this sale.</Text>
            <Field label="Name" value={newCustomer.name} onChangeText={(v) => setNewCustomer({ ...newCustomer, name: v })} autoCapitalize="words" />
            <Field label="Mobile number" value={newCustomer.phone} onChangeText={(v) => setNewCustomer({ ...newCustomer, phone: v })} keyboardType="phone-pad" hint="10 digits. Must be unique in this store" />
            <Field label="Address (optional)" value={newCustomer.address} onChangeText={(v) => setNewCustomer({ ...newCustomer, address: v })} autoCapitalize="sentences" multiline />
            <Field label="Credit limit (₹, optional)" value={newCustomer.creditLimit} onChangeText={(v) => setNewCustomer({ ...newCustomer, creditLimit: v })} keyboardType="decimal-pad" />
            <Pressable onPress={clearCustomer} accessibilityRole="button"><Text style={styles.link}>Cancel new customer</Text></Pressable>
          </View>
        ) : (
          <>
            <Field
              label="Customer name or mobile number"
              value={customerText}
              onChangeText={setCustomerText}
              placeholder="Start typing to find an existing customer"
              autoCapitalize="words"
              hint="Leave blank for a walk-in sale"
            />
            {suggestions.map((c) => (
              <Pressable key={c.id} onPress={() => chooseSaved(c)} accessibilityRole="button" style={styles.suggestion}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemName}>{c.name}</Text>
                  <Text style={styles.muted}>{c.phone || "No phone"} · owes {formatMoney(c.balance)}</Text>
                </View>
                <Text style={styles.link}>Select</Text>
              </Pressable>
            ))}
            {term.length >= 2 && !exactMatch ? (
              <PrimaryButton title={`Add "${customerText.trim()}" as a new customer`} variant="outline" onPress={startNewCustomer} />
            ) : null}
          </>
        )}
      </Card>

      <Card>
        <Text style={styles.heading}>2. Delivery</Text>
        <View style={styles.switchRow}>
          <Text style={styles.itemName}>Deliver to a delivery address</Text>
          <Switch value={delivery} onValueChange={setDelivery} trackColor={{ true: colors.gold, false: "#CFC8B9" }} />
        </View>
        {delivery ? (
          <Field label="Delivery address" value={deliveryAddress} onChangeText={setDeliveryAddress} autoCapitalize="sentences" multiline hint="Printed on the invoice" />
        ) : (
          <Text style={styles.muted}>Off: the customer collects the goods from the shop.</Text>
        )}
      </Card>

      <Card>
        <Text style={styles.heading}>3. Items</Text>
        <Field label="Search items" value={search} onChangeText={setSearch} placeholder="Name or SKU" />
        <View style={styles.switchRow}>
          <Text style={styles.itemName}>Show out-of-stock items too</Text>
          <Switch value={showOutOfStock} onValueChange={setShowOutOfStock} trackColor={{ true: colors.gold, false: "#CFC8B9" }} />
        </View>
        {visibleStock.map((row) => {
          const picked = !!cart[row.itemId];
          return (
            <Pressable key={row.itemId} onPress={() => toggleItem(row)} accessibilityRole="checkbox" accessibilityState={{ checked: picked }} style={[styles.itemRow, picked ? styles.picked : null]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemName}>{row.name}</Text>
                <Text style={styles.muted}>{row.sku} · ₹{row.salePrice} per {row.unit} · {formatQty(row.quantity)} in stock</Text>
              </View>
              <Text style={styles.tick}>{picked ? "✓" : "+"}</Text>
            </Pressable>
          );
        })}
        {allMatching.length > shown ? (
          <PrimaryButton title={`Show more (${allMatching.length - shown} left)`} variant="outline" onPress={() => setShown((n) => n + PAGE)} />
        ) : null}
        {allMatching.length === 0 ? <Text style={styles.muted}>No items to show. Turn on "Show out-of-stock items too" or change the search.</Text> : null}
      </Card>

      {lines.length > 0 ? (
        <Card>
          <Text style={styles.heading}>4. Quantities and discounts</Text>
          {lines.map((l) => (
            <View key={l.item.itemId} style={styles.lineBlock}>
              <Text style={styles.itemName}>{l.item.name}</Text>
              <Text style={styles.muted}>Regular price ₹{l.item.salePrice} per {l.item.unit}</Text>
              {boxPriceAfterDiscount(l.item.salePrice, l.discountType, l.discount) !== null ? (
                <Text style={styles.discounted}>
                  Discounted price ₹{boxPriceAfterDiscount(l.item.salePrice, l.discountType, l.discount)} per {l.item.unit}
                </Text>
              ) : null}
              <Field label={`Quantity (${l.item.unit})`} value={l.quantity} onChangeText={(v) => updateLine(l.item.itemId, { quantity: v })} keyboardType="decimal-pad" />
              <Text style={styles.label}>Discount</Text>
              <Chips options={DISCOUNT_TYPES} value={l.discountType} onChange={(v) => updateLine(l.item.itemId, { discountType: v, discount: "" })} />
              <Field
                label={l.discountType === "percent" ? `Discount % (max ${maxDiscount})` : "Discount per box (₹)"}
                value={l.discount}
                onChangeText={(v) => updateLine(l.item.itemId, { discount: v })}
                keyboardType="decimal-pad"
              />
            </View>
          ))}
          <Text style={styles.total}>Subtotal {formatMoney(estimate.subtotal)}</Text>
          <Text style={styles.muted}>The final total, with GST, is calculated when you save.</Text>
        </Card>
      ) : null}

      {lines.length > 0 ? (
        <Card>
          <Text style={styles.heading}>5. Round-off</Text>
          <Chips options={ROUND_MODES} value={roundMode} onChange={setRoundMode} />
          {roundMode === "manual" ? (
            <Field label="Round-off (₹, between -10 and 10)" value={roundText} onChangeText={setRoundText} keyboardType="numbers-and-punctuation" hint="Use a minus sign to take off, e.g. -0.40" />
          ) : null}
          {roundMode !== "none" ? <Text style={styles.muted}>Round-off {formatMoney(estimate.roundOff)} · estimated total {formatMoney(estimate.total)}</Text> : null}
        </Card>
      ) : null}

      <Card>
        <Text style={styles.heading}>6. Payment</Text>
        <Chips options={PAYMENT_MODES} value={mode} onChange={setMode} />
        {mode === "credit" ? (
          <Field label="Paid now (optional)" value={paidText} onChangeText={setPaidText} keyboardType="decimal-pad" hint="The rest is added to the customer's balance" />
        ) : null}
        <PrimaryButton title="Save sale" onPress={submit} loading={submitting} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: 16, fontWeight: "700", color: colors.charcoal },
  label: { fontSize: 14, fontWeight: "600", color: colors.charcoal },
  body: { fontSize: 14, color: colors.ink },
  muted: { fontSize: 13, color: colors.muted, lineHeight: 19 },
  discounted: { fontSize: 15, fontWeight: "700", color: colors.success },
  itemRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  picked: { backgroundColor: colors.warningBg },
  suggestion: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.sm, backgroundColor: colors.ivory, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  itemName: { fontSize: 15, fontWeight: "600", color: colors.ink },
  tick: { fontSize: 18, fontWeight: "700", color: colors.charcoal, width: 24, textAlign: "center" },
  lineBlock: { gap: spacing.xs, paddingBottom: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  total: { fontSize: 18, fontWeight: "700", color: colors.charcoal },
  selected: { gap: spacing.xs },
  switchRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  link: { fontSize: 14, fontWeight: "700", color: colors.charcoal, textDecorationLine: "underline" },
});
