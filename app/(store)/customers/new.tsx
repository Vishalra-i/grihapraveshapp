import { useState } from "react";
import { Stack, useRouter } from "expo-router";
import { useAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { parseQuantityOrZero } from "@/lib/inventory";
import { Card, Field, Notice, PrimaryButton, Screen } from "@/components/ui";

export default function NewCustomerScreen() {
  const router = useRouter();
  const { token } = useAuth();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [gstin, setGstin] = useState("");
  const [stateCode, setStateCode] = useState("");
  const [creditLimit, setCreditLimit] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function save() {
    setError("");
    if (name.trim().length < 2) return setError("Enter the customer's name.");
    if (phone && !/^\d{10}$/.test(phone)) return setError("Enter a 10-digit mobile number, or leave it blank.");
    const limit = parseQuantityOrZero(creditLimit);
    if (!limit.ok) return setError("Enter the credit limit as a number, or leave it blank.");

    setBusy(true);
    try {
      const result = await api<{ customer: { id: string } }>("/api/customers", {
        method: "POST",
        token,
        body: {
          name: name.trim(), phone, email: email.trim(), address: address.trim(),
          gstin: gstin.trim(), stateCode: stateCode.trim(), creditLimit: limit.value,
        },
      });
      router.replace({ pathname: "/customers/[id]", params: { id: result.customer.id } });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen title="New customer" subtitle="Save customers so you can sell on credit and see their purchase history.">
      <Stack.Screen options={{ title: "New customer" }} />
      {error ? <Notice kind="error">{error}</Notice> : null}
      <Card>
        <Field label="Name" value={name} onChangeText={setName} autoCapitalize="words" />
        <Field label="Mobile number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" hint="Must be unique in this store" />
        <Field label="Email (optional)" value={email} onChangeText={setEmail} keyboardType="email-address" />
        <Field label="Address (optional)" value={address} onChangeText={setAddress} autoCapitalize="sentences" multiline />
        <Field label="GSTIN (optional, for business buyers)" value={gstin} onChangeText={(v) => setGstin(v.toUpperCase())} autoCapitalize="characters" maxLength={15} />
        <Field label="State code (optional)" value={stateCode} onChangeText={setStateCode} keyboardType="number-pad" maxLength={2} hint="e.g. 22 for Chhattisgarh" />
        <Field label="Credit limit (₹)" value={creditLimit} onChangeText={setCreditLimit} keyboardType="decimal-pad" hint="0 means no limit set. Credit sales are blocked above it" />
        <PrimaryButton title="Save customer" onPress={save} loading={busy} />
      </Card>
    </Screen>
  );
}
