import { useCallback, useEffect, useState } from "react";
import { Switch, Text, View, StyleSheet } from "react-native";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import type { Store } from "@/lib/types";
import { colors, spacing } from "@/lib/theme";
import { Badge, Card, Field, Loader, Notice, PrimaryButton, Row, Screen } from "@/components/ui";
import { StaffPanel } from "@/components/StaffPanel";

export default function StoreDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { token } = useAuth();
  const [store, setStore] = useState<Store | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  // Sales settings form
  const [priceIncludesGst, setPriceIncludesGst] = useState(true);
  const [maxDiscount, setMaxDiscount] = useState("0");
  const [invoicePrefix, setInvoicePrefix] = useState("");

  // GST form
  const [gstEnabled, setGstEnabled] = useState(false);
  const [gstin, setGstin] = useState("");
  const [stateCode, setStateCode] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const load = useCallback(async () => {
    try {
      const result = await api<{ store: Store }>(`/api/stores/${id}`, { token });
      setStore(result.store);
      setGstEnabled(result.store.gstEnabled);
      setGstin(result.store.gstin);
      setStateCode(result.store.stateCode);
      setPriceIncludesGst(result.store.priceIncludesGst ?? true);
      setMaxDiscount(String(result.store.maxDiscountPercent ?? 0));
      setInvoicePrefix(result.store.invoicePrefix ?? "");
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id, token]);

  useEffect(() => {
    void load();
  }, [load]);

  async function save(changes: Record<string, unknown>, success: string) {
    setBusy(true);
    setError("");
    setNotice("");
    setFieldErrors({});
    try {
      const result = await api<{ store: Store }>(`/api/stores/${id}`, { method: "PATCH", token, body: changes });
      setStore(result.store);
      setGstEnabled(result.store.gstEnabled);
      setGstin(result.store.gstin);
      setStateCode(result.store.stateCode);
      setNotice(success);
    } catch (err) {
      const details = (err as { details?: Record<string, string[]> }).details;
      if (details) setFieldErrors(details);
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Loader />;
  if (!store) return <Screen><Notice kind="error">{error || "Store not found."}</Notice></Screen>;

  const isActive = store.status === "active";

  return (
    <Screen title={store.name} subtitle={`Store code ${store.code}`}>
      <Stack.Screen options={{ title: "Store" }} />
      {error ? <Notice kind="error">{error}</Notice> : null}
      {notice ? <Notice kind="success">{notice}</Notice> : null}

      <Card>
        <View style={styles.head}>
          <Text style={styles.cardTitle}>Store status</Text>
          <Badge label={isActive ? "Active" : "Inactive"} tone={isActive ? "good" : "bad"} />
        </View>
        <Text style={styles.body}>
          {isActive
            ? "Staff of this store can sign in and work."
            : "Staff of this store cannot sign in until the store is reactivated."}
        </Text>
        <PrimaryButton
          title={isActive ? "Deactivate store" : "Reactivate store"}
          variant={isActive ? "danger" : "outline"}
          loading={busy}
          onPress={() => save({ status: isActive ? "inactive" : "active" }, isActive ? "Store deactivated." : "Store reactivated.")}
        />
      </Card>

      <PrimaryButton title="View stock and history" variant="outline" onPress={() => router.push({ pathname: "/stores/[id]/stock", params: { id: store.id } })} />
      <PrimaryButton title="Sales overview" variant="outline" onPress={() => router.push("/overview")} />
      <PrimaryButton title="Sales and stock reports" variant="outline" onPress={() => router.push({ pathname: "/(admin)/reports", params: { storeId: store.id } })} />

      <Card>
        <Text style={styles.cardTitle}>Store details</Text>
        <Row label="Code" value={store.code} />
        {store.address ? <Row label="Address" value={store.address} /> : null}
        {store.phone ? <Row label="Phone" value={store.phone} /> : null}
      </Card>

      <Card>
        <Text style={styles.cardTitle}>Sales settings</Text>
        <Text style={styles.body}>Set how prices work and how far staff can discount for this store.</Text>
        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>Sale prices include GST</Text>
          <Switch value={priceIncludesGst} onValueChange={setPriceIncludesGst} trackColor={{ true: colors.gold, false: "#CFC8B9" }} />
        </View>
        <Field label="Maximum discount (%)" value={maxDiscount} onChangeText={setMaxDiscount} keyboardType="decimal-pad" hint="Staff cannot give more than this on any item" />
        <Field label="Invoice prefix" value={invoicePrefix} onChangeText={(v) => setInvoicePrefix(v.toUpperCase())} autoCapitalize="characters" maxLength={10} hint="Leave blank to use the store code" />
        <PrimaryButton
          title="Save sales settings"
          loading={busy}
          onPress={() => {
            const pct = Number(maxDiscount);
            if (Number.isNaN(pct) || pct < 0 || pct > 100) return setError("Maximum discount must be between 0 and 100.");
            void save({ priceIncludesGst, maxDiscountPercent: pct, invoicePrefix }, "Sales settings saved.");
          }}
        />
      </Card>

      <Card>
        <Text style={styles.cardTitle}>GST invoices</Text>
        <Text style={styles.body}>
          Turn this on only when the store is ready to issue GST invoices. It needs the store's GSTIN and state code.
        </Text>
        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>GST enabled</Text>
          <Switch value={gstEnabled} onValueChange={setGstEnabled} trackColor={{ true: colors.gold, false: "#CFC8B9" }} />
        </View>
        <Field
          label="GSTIN"
          value={gstin}
          onChangeText={(value) => setGstin(value.toUpperCase())}
          autoCapitalize="characters"
          maxLength={15}
          error={fieldErrors.gstin?.[0]}
        />
        <Field
          label="State code"
          value={stateCode}
          onChangeText={setStateCode}
          keyboardType="number-pad"
          maxLength={2}
          hint="Two digits, e.g. 22 for Chhattisgarh"
          error={fieldErrors.stateCode?.[0]}
        />
        <PrimaryButton
          title="Save GST settings"
          loading={busy}
          onPress={() => save({ gstEnabled, gstin, stateCode }, "GST settings saved.")}
        />
      </Card>

      <Text style={styles.section}>Staff</Text>
      <StaffPanel storeId={store.id} canCreateManager />
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: spacing.sm },
  cardTitle: { fontSize: 16, fontWeight: "800", color: colors.charcoal },
  body: { fontSize: 14, color: colors.muted, lineHeight: 20 },
  switchRow: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: spacing.sm, paddingVertical: spacing.xs },
  switchLabel: { fontSize: 15, fontWeight: "600", color: colors.charcoal },
  section: { fontSize: 18, fontWeight: "700", color: colors.charcoal, marginTop: spacing.md },
});
