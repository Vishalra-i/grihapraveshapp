import { useState } from "react";
import { useRouter } from "expo-router";
import { useAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { Card, Field, Notice, PrimaryButton, Screen } from "@/components/ui";

export default function NewStoreScreen() {
  const router = useRouter();
  const { token } = useAuth();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    setError("");
    if (!name.trim()) return setError("Enter the store name.");
    if (!code.trim()) return setError("Enter a store code, e.g. JASH1.");

    setSubmitting(true);
    try {
      const result = await api<{ store: { id: string } }>("/api/stores", {
        method: "POST",
        token,
        body: { name: name.trim(), code: code.trim(), address: address.trim(), phone: phone.trim() },
      });
      router.replace({ pathname: "/stores/[id]", params: { id: result.store.id } });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Screen subtitle="GST stays off until you enable it for this store from its page.">
      <Card>
        {error ? <Notice kind="error">{error}</Notice> : null}
        <Field label="Store name" value={name} onChangeText={setName} autoCapitalize="words" placeholder="Griha Pravesh Jashpur" />
        <Field label="Store code" value={code} onChangeText={setCode} autoCapitalize="characters" hint="Short and unique, e.g. JASH1" />
        <Field label="Address" value={address} onChangeText={setAddress} autoCapitalize="sentences" multiline />
        <Field label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
        <PrimaryButton title="Create store" onPress={submit} loading={submitting} />
      </Card>
    </Screen>
  );
}
