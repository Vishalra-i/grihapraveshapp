import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Stack, useRouter } from "expo-router";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { parseQuantityOrZero, UNIT_SUGGESTIONS, type Category, type DirectoryStore } from "@/lib/inventory";
import { colors, spacing } from "@/lib/theme";
import { Card, Field, Notice, PrimaryButton, Screen } from "@/components/ui";
import { Chips } from "@/components/Chips";

type OpeningInput = { quantity: string; lowLevel: string };

export default function NewItemScreen() {
  const router = useRouter();
  const { token } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [stores, setStores] = useState<DirectoryStore[]>([]);

  const [sku, setSku] = useState("");
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [unit, setUnit] = useState("box");
  const [salePrice, setSalePrice] = useState("");
  const [purchasePrice, setPurchasePrice] = useState("");
  const [hsnCode, setHsnCode] = useState("");
  const [gstRate, setGstRate] = useState("0");
  const [maxDiscount, setMaxDiscount] = useState("");
  const [description, setDescription] = useState("");
  const [opening, setOpening] = useState<Record<string, OpeningInput>>({});

  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<{ id: string; name: string; sku: string } | null>(null);

  // Clears the item details but keeps category, unit, prices and GST, so the next item is quick to add.
  function addAnother() {
    setCreated(null);
    setSku("");
    setName("");
    setDescription("");
    setOpening({});
    setError("");
  }

  useEffect(() => {
    (async () => {
      try {
        const [cats, storeList] = await Promise.all([
          api<{ categories: Category[] }>("/api/categories", { token }),
          api<{ stores: DirectoryStore[] }>("/api/stores/directory", { token }),
        ]);
        setCategories(cats.categories.filter((c) => c.isActive));
        setStores(storeList.stores);
      } catch (err) {
        setError(errorMessage(err));
      }
    })();
  }, [token]);

  function setOpeningField(storeId: string, field: keyof OpeningInput, value: string) {
    setOpening((prev) => {
      const current = prev[storeId] ?? { quantity: "", lowLevel: "" };
      return { ...prev, [storeId]: { ...current, [field]: value } };
    });
  }

  async function submit() {
    setError("");
    if (!sku.trim()) return setError("Enter a SKU, e.g. GP-001.");
    if (!name.trim()) return setError("Enter the item name.");
    if (!categoryId) return setError("Choose a category.");
    const sale = Number(salePrice);
    const purchase = Number(purchasePrice);
    if (salePrice === "" || Number.isNaN(sale) || sale < 0) return setError("Enter a valid sale price.");
    if (purchasePrice === "" || Number.isNaN(purchase) || purchase < 0) return setError("Enter a valid purchase price.");
    const gst = Number(gstRate || "0");
    if (Number.isNaN(gst) || gst < 0 || gst > 28) return setError("GST rate must be between 0 and 28.");

    const openingStocks: { storeId: string; quantity: number; lowStockLevel: number }[] = [];
    for (const store of stores) {
      const entry = opening[store.id];
      if (!entry || (entry.quantity.trim() === "" && entry.lowLevel.trim() === "")) continue;
      const qty = parseQuantityOrZero(entry.quantity);
      if (!qty.ok) return setError(`${store.name}: ${qty.error}`);
      const low = parseQuantityOrZero(entry.lowLevel);
      if (!low.ok) return setError(`${store.name}: ${low.error}`);
      openingStocks.push({ storeId: store.id, quantity: qty.value, lowStockLevel: low.value });
    }

    setSubmitting(true);
    try {
      const result = await api<{ item: { id: string } }>("/api/items", {
        method: "POST",
        token,
        body: {
          sku: sku.trim(),
          name: name.trim(),
          categoryId,
          unit: unit.trim() || "box",
          salePrice: sale,
          purchasePrice: purchase,
          hsnCode: hsnCode.trim(),
          gstRate: gst,
          maxDiscountPercent: maxDiscount.trim() === "" ? null : Number(maxDiscount),
          description: description.trim(),
          openingStocks,
        },
      });
      setCreated({ id: result.item.id, name: name.trim(), sku: sku.trim() });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Screen title="New item" subtitle="Only the admin adds items. Enter opening stock for each store that has this item.">
      <Stack.Screen options={{ title: "New item" }} />
      {error ? <Notice kind="error">{error}</Notice> : null}
      {created ? (
        <Card>
          <Notice kind="success">Saved: {created.sku} {created.name}</Notice>
          <PrimaryButton title="Add another item" onPress={addAnother} />
          <PrimaryButton title="Open this item" variant="outline" onPress={() => router.push({ pathname: "/items/[id]", params: { id: created.id } })} />
        </Card>
      ) : null}

      <Card>
        <Field label="SKU" value={sku} onChangeText={setSku} autoCapitalize="characters" placeholder="GP-001" />
        <Field label="Item name" value={name} onChangeText={setName} autoCapitalize="words" />
        <Text style={styles.label}>Category</Text>
        <Chips options={categories.map((c) => ({ value: c.id, label: c.name }))} value={categoryId} onChange={setCategoryId} />
        <Text style={styles.label}>Unit</Text>
        <Chips options={UNIT_SUGGESTIONS.map((u) => ({ value: u, label: u }))} value={unit as (typeof UNIT_SUGGESTIONS)[number]} onChange={setUnit} />
        <Field label="Or type a unit" value={unit} onChangeText={setUnit} autoCapitalize="none" />
        <Field label="Sale price (₹)" value={salePrice} onChangeText={setSalePrice} keyboardType="decimal-pad" />
        <Field label="Purchase price (₹)" value={purchasePrice} onChangeText={setPurchasePrice} keyboardType="decimal-pad" hint="Visible only to the admin" />
        <Field label="HSN code" value={hsnCode} onChangeText={setHsnCode} keyboardType="number-pad" hint="Needed for GST invoices" />
        <Field label="GST rate (%)" value={gstRate} onChangeText={setGstRate} keyboardType="decimal-pad" />
        <Field label="Maximum discount for this item (%)" value={maxDiscount} onChangeText={setMaxDiscount} keyboardType="decimal-pad" hint="Leave blank to use the store's limit" />
        <Field label="Description" value={description} onChangeText={setDescription} multiline autoCapitalize="sentences" />
      </Card>

      <Card>
        <Text style={styles.heading}>Opening stock by store</Text>
        <Text style={styles.muted}>Leave a store blank if it does not stock this item.</Text>
        {stores.map((store) => {
          const entry = opening[store.id] ?? { quantity: "", lowLevel: "" };
          return (
            <View key={store.id} style={styles.storeBlock}>
              <Text style={styles.storeName}>{store.name} <Text style={styles.code}>{store.code}</Text></Text>
              <View style={styles.pair}>
                <View style={{ flex: 1 }}>
                  <Field label={`Opening (${unit || "box"})`} value={entry.quantity} onChangeText={(v) => setOpeningField(store.id, "quantity", v)} keyboardType="decimal-pad" />
                </View>
                <View style={{ flex: 1 }}>
                  <Field label="Alert at or below" value={entry.lowLevel} onChangeText={(v) => setOpeningField(store.id, "lowLevel", v)} keyboardType="decimal-pad" />
                </View>
              </View>
            </View>
          );
        })}
      </Card>

      <PrimaryButton title="Create item" onPress={submit} loading={submitting} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 14, fontWeight: "600", color: colors.charcoal, marginTop: spacing.xs },
  heading: { fontSize: 16, fontWeight: "700", color: colors.charcoal },
  muted: { fontSize: 13, color: colors.muted },
  storeBlock: { gap: spacing.xs, paddingTop: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  storeName: { fontSize: 15, fontWeight: "700", color: colors.ink },
  code: { fontSize: 12, color: colors.muted },
  pair: { flexDirection: "row", gap: spacing.sm },
});
