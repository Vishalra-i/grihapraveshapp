import type { ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type KeyboardTypeOptions,
  type TextInputProps,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors, spacing } from "@/lib/theme";

export function Screen({ title, subtitle, children, refreshControl }: {
  title?: string;
  subtitle?: string;
  children: ReactNode;
  refreshControl?: React.ComponentProps<typeof ScrollView>["refreshControl"];
}) {
  const { width } = useWindowDimensions();
  const pageMaxWidth = width >= 1280 ? 1180 : width >= 768 ? 900 : 640;

  return (
    <SafeAreaView style={styles.safe} edges={["bottom", "left", "right"]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={refreshControl}
      >
        <View style={[styles.pageContent, { maxWidth: pageMaxWidth }]}>
          {title ? <Text style={styles.title}>{title}</Text> : null}
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          {children}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export function Loader() {
  return (
    <View style={styles.loader}>
      <ActivityIndicator size="large" color={colors.charcoal} />
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: object }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Field({ label, error, hint, ...input }: TextInputProps & {
  label: string;
  error?: string;
  hint?: string;
  keyboardType?: KeyboardTypeOptions;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.stone}
        autoCapitalize="none"
        autoCorrect={false}
        style={[styles.input, error ? styles.inputError : null]}
        {...input}
      />
      {error ? <Text style={styles.fieldError}>{error}</Text> : hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

export function PrimaryButton({ title, onPress, loading, disabled, variant = "primary" }: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: "primary" | "outline" | "danger";
}) {
  const isBlocked = loading || disabled;
  const bg = variant === "primary" ? colors.charcoal : "transparent";
  const fg = variant === "outline" ? colors.charcoal : variant === "danger" ? colors.danger : colors.ivory;
  const border = variant === "danger" ? colors.danger : colors.charcoal;
  return (
    <Pressable
      onPress={onPress}
      disabled={isBlocked}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, borderColor: border, opacity: isBlocked ? 0.55 : pressed ? 0.85 : 1 },
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : <Text style={[styles.buttonText, { color: fg }]}>{title}</Text>}
    </Pressable>
  );
}

export function Notice({ kind, children }: { kind: "error" | "success" | "info"; children: ReactNode }) {
  const map = {
    error: { bg: colors.dangerBg, fg: colors.danger },
    success: { bg: colors.successBg, fg: colors.success },
    info: { bg: colors.warningBg, fg: colors.warning },
  }[kind];
  return (
    <View style={[styles.notice, { backgroundColor: map.bg }]} accessibilityRole="alert">
      <Text style={[styles.noticeText, { color: map.fg }]}>{children}</Text>
    </View>
  );
}

export function Badge({ label, tone = "neutral" }: { label: string; tone?: "neutral" | "good" | "warn" | "bad" | "info" }) {
  const palette = {
    neutral: { bg: "#EEF2F7", fg: "#475569" },
    good: { bg: colors.successBg, fg: colors.success },
    warn: { bg: colors.warningBg, fg: colors.warning },
    bad: { bg: colors.dangerBg, fg: colors.danger },
    info: { bg: "#EAF1FF", fg: colors.gold },
  }[tone];
  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }]}>
      <Text style={[styles.badgeText, { color: palette.fg }]}>{label}</Text>
    </View>
  );
}

export function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

export function ComingSoon({ title, text }: { title: string; text: string }) {
  return (
    <Card>
      <Text style={styles.cardTitle}>{title}</Text>
      <Text style={styles.body}>{text}</Text>
    </Card>
  );
}

export const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.ivory },
  content: { flexGrow: 1, alignItems: "center", paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.xxl },
  scroll: { flex: 1, width: "100%" },
  pageContent: { width: "100%", alignSelf: "center", gap: spacing.md },
  title: { fontSize: 26, fontWeight: "700", color: colors.charcoal },
  subtitle: { fontSize: 15, color: colors.muted, marginBottom: spacing.sm, lineHeight: 21 },
  loader: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.ivory },
  card: { backgroundColor: colors.white, borderRadius: 16, padding: spacing.lg, gap: spacing.md, borderWidth: 1, borderColor: colors.line, shadowColor: "#142B4A", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.035, shadowRadius: 8, elevation: 1 },
  cardTitle: { fontSize: 17, fontWeight: "700", color: colors.charcoal },
  body: { fontSize: 15, color: colors.muted, lineHeight: 21 },
  field: { gap: spacing.xs },
  label: { fontSize: 14, fontWeight: "600", color: colors.charcoal },
  input: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, paddingHorizontal: spacing.md, paddingVertical: 12, fontSize: 16, color: colors.ink, borderRadius: 10 },
  inputError: { borderColor: colors.danger },
  fieldError: { color: colors.danger, fontSize: 13 },
  hint: { color: colors.muted, fontSize: 13 },
  button: { borderWidth: 1, paddingVertical: 14, alignItems: "center", justifyContent: "center", minHeight: 50, borderRadius: 10 },
  buttonText: { fontSize: 16, fontWeight: "600" },
  notice: { padding: spacing.md, borderRadius: 10 },
  noticeText: { fontSize: 14, lineHeight: 20 },
  badge: { alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  badgeText: { fontSize: 10, fontWeight: "800", letterSpacing: 0.25 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: spacing.sm, paddingVertical: spacing.xs },
  rowLabel: { color: colors.muted, fontSize: 13, flexShrink: 0 },
  rowValue: { color: colors.ink, fontSize: 13, fontWeight: "700", textAlign: "right", flexShrink: 1, maxWidth: "68%" },
});
