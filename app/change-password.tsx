import { useState } from "react";
import { Redirect, useRouter } from "expo-router";
import { useAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { homeFor } from "@/lib/routing";
import type { CurrentUser } from "@/lib/types";
import { Card, Field, Notice, PrimaryButton, Screen } from "@/components/ui";
import { Loader } from "@/components/ui";

type ChangeResponse = { token: string; user: CurrentUser };

export default function ChangePasswordScreen() {
  const router = useRouter();
  const { status, user, token, setSession } = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (status === "loading") return <Loader />;
  if (status !== "signedIn" || !user || !token) return <Redirect href="/login" />;
  if (!user.mustChangePassword) return <Redirect href={homeFor(user)} />;

  async function submit() {
    setError("");
    if (next.length < 12) return setError("Use at least 12 characters.");
    if (next !== confirm) return setError("The new passwords do not match.");
    if (next === current) return setError("Choose a password different from the current one.");

    setSubmitting(true);
    try {
      const result = await api<ChangeResponse>("/api/auth/change-password", {
        method: "POST",
        token,
        body: { currentPassword: current, newPassword: next },
      });
      await setSession(result.token, result.user);
      router.replace(homeFor(result.user));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Screen subtitle="You signed in with a temporary password. Choose a new one to continue.">
      <Card>
        {error ? <Notice kind="error">{error}</Notice> : null}
        <Field label="Current password" value={current} onChangeText={setCurrent} secureTextEntry textContentType="password" />
        <Field label="New password" value={next} onChangeText={setNext} secureTextEntry textContentType="newPassword" hint="At least 12 characters" />
        <Field label="Confirm new password" value={confirm} onChangeText={setConfirm} secureTextEntry textContentType="newPassword" />
        <PrimaryButton title="Save and continue" onPress={submit} loading={submitting} />
      </Card>
    </Screen>
  );
}
