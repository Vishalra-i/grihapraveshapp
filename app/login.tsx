import { useState } from "react";
import { Redirect } from "expo-router";
import { KeyboardAvoidingView, Platform, Text, View, StyleSheet } from "react-native";
import { useAuth } from "@/lib/auth";
import { errorMessage } from "@/lib/api";
import { homeFor } from "@/lib/routing";
import { colors, spacing } from "@/lib/theme";
import { Card, Field, Notice, PrimaryButton, Screen } from "@/components/ui";

export default function LoginScreen() {
  const { status, user, signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Already signed in: go to the right area.
  if (status === "signedIn" && user) return <Redirect href={homeFor(user)} />;

  async function submit() {
    setError("");
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setSubmitting(true);
    try {
      await signIn(email.trim(), password);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Screen>
        <View style={styles.brand}>
          <Text style={styles.brandName}>GRIHA PRAVESH</Text>
          <Text style={styles.brandSub}>TILES • GRANITE • SURFACES</Text>
        </View>
        <Text style={styles.heading}>Store login</Text>
        <Text style={styles.subtitle}>Sign in with the email and password your admin gave you.</Text>

        <Card>
          {error ? <Notice kind="error">{error}</Notice> : null}
          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            textContentType="emailAddress"
            autoComplete="email"
            placeholder="you@grihapravesh.site"
          />
          <Field
            label="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            textContentType="password"
            autoComplete="password"
            onSubmitEditing={submit}
            returnKeyType="go"
          />
          <PrimaryButton title="Sign in" onPress={submit} loading={submitting} />
        </Card>

        <Text style={styles.footer}>Having trouble signing in? Contact your store admin.</Text>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  brand: { alignItems: "center", marginTop: spacing.xl, marginBottom: spacing.md },
  brandName: { fontSize: 20, fontWeight: "700", letterSpacing: 2, color: colors.charcoal },
  brandSub: { fontSize: 10, letterSpacing: 3, color: colors.gold, fontWeight: "600", marginTop: 4 },
  heading: { fontSize: 24, fontWeight: "700", color: colors.charcoal, textAlign: "center" },
  subtitle: { fontSize: 15, color: colors.muted, textAlign: "center", marginBottom: spacing.md, lineHeight: 21 },
  footer: { textAlign: "center", color: colors.muted, fontSize: 13, marginTop: spacing.md },
});
