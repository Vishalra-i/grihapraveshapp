import { useEffect, useState } from "react";
import { Stack, useLocalSearchParams } from "expo-router";
import { Switch, StyleSheet, Text, View } from "react-native";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { UNIT_SUGGESTIONS, type Category, type CatalogueItem } from "@/lib/inventory";
import { colors, spacing } from "@/lib/theme";
import { Card, Field, Loader, Notice, PrimaryButton, Row, Screen } from "@/components/ui";
import { Chips } from "@/components/Chips";

export default function EditItemScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { token } = useAuth();
  const [item, setItem] = useState<CatalogueItem | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [unit, setUnit] = useState("");
  const [salePrice, setSalePrice] = useState("");
  const [purchasePrice, setPurchasePrice] = useState("");
  const [hsnCode, setHsnCode] = useState("");
  const [gstRate, setGstRate] = useState("");
  const [maxDiscount, setMaxDiscount] = useState("");
  const [description, setDescription] = useState("");
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [list, cats] = await Promise.all([
          api<{ items: CatalogueItem[] }>("/api/items?includeInactive=true", { token }),
          api<{ categories: Category[] }>("/api/categories", { token }),
        ]);
        const found = list.items.find((i) => i.id === id) ?? null;
        setCategories(cats.categories);
        setItem(found);
        if (found) fill(found);
      } catch (err) {
        setError(errorMessage(err));
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, token]);

  function fill(i: CatalogueItem) {
    setName(i.name);
    setCategoryId(i.categoryId);
    setUnit(i.unit);
    setSalePrice(String(i.salePrice));
    setPurchasePrice(String(i.purchasePrice));
    setHsnCode(i.hsnCode);
    setGstRate(String(i.gstRate));
    setMaxDiscount(i.maxDiscountPercent === null || i.maxDiscountPercent === undefined ? "" : String(i.maxDiscountPercent));
    setDescription(i.description);
    setIsActive(i.isActive);
  }

  async function save() {
    setError("");
    setNotice("");
    const sale = Number(salePrice);
    const purchase = Number(purchasePrice);
    const gst = Number(gstRate || "0");
    if (salePrice === "" || Number.isNaN(sale) || sale < 0) return setError("Enter a valid sale price.");
    if (purchasePrice === "" || Number.isNaN(purchase) || purchase < 0) return setError("Enter a valid purchase price.");
    if (Number.isNaN(gst) || gst < 0 || gst > 28) return setError("GST rate must be between 0 and 28.");

    setBusy(true);
    try {
      const result = await api<{ item: CatalogueItem }>(`/api/items/${id}`, {
        method: "PATCH",
        token,
        body: { name: name.trim(), categoryId, unit: unit.trim() || "box", salePrice: sale, purchasePrice: purchase, hsnCode: hsnCode.trim(), gstRate: gst, maxDiscountPercent: maxDiscount.trim() === "" ? null : Number(maxDiscount), description: description.trim(), isActive },
      });
      setItem(result.item);
      setNotice("Item saved. Existing stock quantities are not changed.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (!item && !error) return <Loader />;
  if (!item) return <Screen><Notice kind="error">{error || "Item not found."}</Notice></Screen>;

  return (
    <Screen title={item.name} subtitle={`${item.sku}`}>
      <Stack.Screen options={{ title: "Edit item" }} />
      {error ? <Notice kind="error">{error}</Notice> : null}
      {notice ? <Notice kind="success">{notice}</Notice> : null}

      <Card>
        <Row label="SKU" value={item.sku} />
        <Field label="Item name" value={name} onChangeText={setName} autoCapitalize="words" />
        <Text style={styles.label}>Category</Text>
        <Chips options={categories.map((c) => ({ value: c.id, label: c.name }))} value={categoryId} onChange={setCategoryId} />
        <Text style={styles.label}>Unit</Text>
        <Chips options={UNIT_SUGGESTIONS.map((u) => ({ value: u, label: u }))} value={unit as (typeof UNIT_SUGGESTIONS)[number]} onChange={setUnit} />
        <Field label="Or type a unit" value={unit} onChangeText={setUnit} autoCapitalize="none" hint="Changing the unit does not change stock quantities" />
        <Field label="Sale price (₹)" value={salePrice} onChangeText={setSalePrice} keyboardType="decimal-pad" />
        <Field label="Purchase price (₹)" value={purchasePrice} onChangeText={setPurchasePrice} keyboardType="decimal-pad" />
        <Field label="HSN code" value={hsnCode} onChangeText={setHsnCode} keyboardType="number-pad" />
        <Field label="GST rate (%)" value={gstRate} onChangeText={setGstRate} keyboardType="decimal-pad" />
        <Field label="Maximum discount for this item (%)" value={maxDiscount} onChangeText={setMaxDiscount} keyboardType="decimal-pad" hint="Leave blank to use the store's limit" />
        <Field label="Description" value={description} onChangeText={setDescription} multiline autoCapitalize="sentences" />
        <View style={styles.switchRow}>
          <Text style={styles.label}>Active (shown to stores)</Text>
          <Switch value={isActive} onValueChange={setIsActive} trackColor={{ true: colors.gold, false: "#CFC8B9" }} />
        </View>
        <PrimaryButton title="Save item" onPress={save} loading={busy} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 13, fontWeight: "700", color: colors.charcoal, marginTop: spacing.xs },
  switchRow: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: spacing.sm, paddingVertical: spacing.sm },
});
