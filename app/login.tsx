import { useState } from "react";
import { Redirect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { KeyboardAvoidingView, Platform, Text, View, StyleSheet, useWindowDimensions } from "react-native";
import { useAuth } from "@/lib/auth";
import { errorMessage } from "@/lib/api";
import { homeFor } from "@/lib/routing";
import { colors, spacing } from "@/lib/theme";
import { Badge, Card, Field, Notice, PrimaryButton, Screen } from "@/components/ui";

export default function LoginScreen() {
  const { status, user, signIn } = useAuth();
  const { width } = useWindowDimensions();
  const isWide = width >= 900;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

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
    <KeyboardAvoidingView style={styles.keyboard} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Screen>
        <View style={[styles.layout, isWide && styles.layoutWide]}>
          <View style={styles.brandPanel}>
            <View style={styles.brandTop}>
              <View style={styles.logoMark}>
                <Ionicons name="business-outline" size={26} color="#FFFFFF" />
              </View>
              <View>
                <Text style={styles.brandName}>GRIHA PRAVESH</Text>
                <Text style={styles.brandSub}>TILES · GRANITE · SURFACES</Text>
              </View>
            </View>
            <View style={styles.brandCopy}>
              <Badge label="BUSINESS WORKSPACE" tone="info" />
              <Text style={styles.brandHeadline}>Your business.{"\n"}One clear view.</Text>
              <Text style={styles.brandDescription}>Manage sales, inventory, customers and store operations from one secure workspace.</Text>
            </View>
            <View style={styles.trustRow}>
              <Ionicons name="shield-checkmark-outline" size={17} color="#BFD2F5" />
              <Text style={styles.trustText}>Secure access for authorised team members</Text>
            </View>
            <View pointerEvents="none" style={styles.brandDecoration}>
              <Ionicons name="grid-outline" size={180} color="#FFFFFF" />
            </View>
          </View>

          <View style={styles.formPanel}>
            <Text style={styles.formEyebrow}>WELCOME BACK</Text>
            <Text style={styles.heading}>Sign in to your account</Text>
            <Text style={styles.subtitle}>Use the credentials provided by your administrator.</Text>
            <Card style={styles.formCard}>
              {error ? <Notice kind="error">{error}</Notice> : null}
              <Field label="Work email" value={email} onChangeText={setEmail} keyboardType="email-address" textContentType="emailAddress" autoComplete="email" placeholder="name@company.com" returnKeyType="next" />
              <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry textContentType="password" autoComplete="password" onSubmitEditing={submit} returnKeyType="go" placeholder="Enter your password" />
              <PrimaryButton title="Sign in securely" onPress={submit} loading={submitting} />
              <View style={styles.securityNote}>
                <Ionicons name="lock-closed-outline" size={14} color={colors.muted} />
                <Text style={styles.securityText}>Your session is protected and encrypted.</Text>
              </View>
            </Card>
            <Text style={styles.footer}>Having trouble signing in? Contact your store administrator.</Text>
          </View>
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  keyboard: { flex: 1, backgroundColor: colors.ivory },
  layout: { width: "100%", maxWidth: 520, alignSelf: "center", gap: spacing.lg, paddingVertical: spacing.md },
  layoutWide: { maxWidth: 980, flexDirection: "row", alignItems: "stretch", gap: spacing.xl, paddingVertical: spacing.xxl },
  brandPanel: { minHeight: 250, flex: 1, backgroundColor: colors.charcoal, borderRadius: 20, padding: spacing.xl, justifyContent: "space-between", overflow: "hidden", gap: spacing.xl },
  brandTop: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  logoMark: { width: 48, height: 48, borderRadius: 14, backgroundColor: "#2B4162", alignItems: "center", justifyContent: "center" },
  brandName: { color: "#FFFFFF", fontSize: 16, fontWeight: "900", letterSpacing: 1.2 },
  brandSub: { color: "#BDD0EF", fontSize: 9, fontWeight: "700", letterSpacing: 1.8, marginTop: 4 },
  brandCopy: { gap: spacing.md, maxWidth: 420 },
  brandHeadline: { color: "#FFFFFF", fontSize: 32, lineHeight: 39, fontWeight: "900", letterSpacing: -0.8 },
  brandDescription: { color: "#D0DCEC", fontSize: 14, lineHeight: 22, maxWidth: 370 },
  trustRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  trustText: { color: "#D0DCEC", fontSize: 11, fontWeight: "600" },
  brandDecoration: { position: "absolute", right: -38, bottom: -48, opacity: 0.035, transform: [{ rotate: "-12deg" }] },
  formPanel: { flex: 1, justifyContent: "center", gap: spacing.sm, paddingVertical: spacing.lg },
  formEyebrow: { color: colors.gold, fontSize: 10, fontWeight: "900", letterSpacing: 1.6 },
  heading: { fontSize: 27, lineHeight: 34, fontWeight: "900", color: colors.charcoal, letterSpacing: -0.7 },
  subtitle: { fontSize: 14, color: colors.muted, marginBottom: spacing.sm, lineHeight: 21 },
  formCard: { padding: spacing.xl, borderRadius: 18, gap: spacing.lg },
  securityNote: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginTop: spacing.xs },
  securityText: { color: colors.muted, fontSize: 11 },
  footer: { color: colors.muted, fontSize: 12, marginTop: spacing.md, lineHeight: 18 },
});
