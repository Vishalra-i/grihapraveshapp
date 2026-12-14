import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Stack } from "expo-router";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { Category } from "@/lib/inventory";
import { colors, spacing } from "@/lib/theme";
import { Badge, Card, Field, Notice, PrimaryButton, Screen } from "@/components/ui";

export default function CategoriesScreen() {
  const { token } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [name, setName] = useState("");
  const [sortOrder, setSortOrder] = useState("0");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const result = await api<{ categories: Category[] }>("/api/categories", { token });
      setCategories(result.categories);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  async function add() {
    setError("");
    setNotice("");
    if (name.trim().length < 2) return setError("Enter a category name.");
    setBusy(true);
    try {
      await api("/api/categories", { method: "POST", token, body: { name: name.trim(), sortOrder: Number(sortOrder) || 0, isActive: true } });
      setName("");
      setSortOrder("0");
      setNotice("Category added.");
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function toggle(category: Category) {
    setError("");
    try {
      await api(`/api/categories/${category.id}`, { method: "PATCH", token, body: { isActive: !category.isActive } });
      await load();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <Screen title="Categories" subtitle="Items are grouped by category in the stores and on invoices.">
      <Stack.Screen options={{ title: "Categories" }} />
      {error ? <Notice kind="error">{error}</Notice> : null}
      {notice ? <Notice kind="success">{notice}</Notice> : null}

      <Card>
        <Text style={styles.heading}>Add a category</Text>
        <Field label="Name" value={name} onChangeText={setName} autoCapitalize="words" placeholder="e.g. Wall Tiles" />
        <Field label="Sort order" value={sortOrder} onChangeText={setSortOrder} keyboardType="number-pad" hint="Lower numbers appear first" />
        <PrimaryButton title="Add category" onPress={add} loading={busy} />
      </Card>

      {categories.map((category) => (
        <Pressable key={category.id} onPress={() => toggle(category)} accessibilityRole="button" accessibilityHint="Tap to show or hide" style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{category.name}</Text>
            <Text style={styles.muted}>Order {category.sortOrder}</Text>
          </View>
          {category.isActive ? <Badge label="Shown" tone="good" /> : <Badge label="Hidden" tone="neutral" />}
        </Pressable>
      ))}
      {categories.length === 0 ? <Text style={styles.muted}>No categories yet.</Text> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: 15, fontWeight: "900", color: colors.charcoal },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.md, backgroundColor: colors.white, padding: spacing.lg, borderRadius: 14, borderWidth: 1, borderColor: colors.line, shadowColor: colors.charcoal, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.03, shadowRadius: 7, elevation: 1 },
  name: { fontSize: 15, fontWeight: "800", color: colors.ink },
  muted: { fontSize: 12, lineHeight: 18, color: colors.muted },
});
