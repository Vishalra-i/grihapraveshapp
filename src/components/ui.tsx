import type { ReactNode } from "react";
import {
  Modal,
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type TextInputProps,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { colors, spacing } from "@/lib/theme";

export function Screen({ title, subtitle, children, refreshControl }: {
  title?: string;
  subtitle?: string;
  children: ReactNode;
  refreshControl?: React.ComponentProps<typeof ScrollView>["refreshControl"];
}) {
  const router = useRouter();
  const canGoBack = router.canGoBack();
  return (
    <SafeAreaView style={styles.safe} edges={["bottom", "left", "right"]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" refreshControl={refreshControl}>
        {canGoBack ? (
          <Pressable onPress={() => router.back()} accessibilityRole="button" style={styles.back}>
            <Text style={styles.backText}>← Back</Text>
          </Pressable>
        ) : null}
        {title ? <Text style={styles.title}>{title}</Text> : null}
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        {children}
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
  const palettes = {
    neutral: { bg: "#EEF2F7", fg: "#475569" },
    good: { bg: colors.successBg, fg: colors.success },
    warn: { bg: colors.warningBg, fg: colors.warning },
    bad: { bg: colors.dangerBg, fg: colors.danger },
    info: { bg: "#EAF1FF", fg: colors.gold },
  };
  const palette = palettes[tone] ?? palettes.neutral;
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
  back: { alignSelf: "flex-start", paddingVertical: spacing.xs, paddingRight: spacing.md },
  backText: { fontSize: 15, fontWeight: "700", color: colors.charcoal },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  title: { fontSize: 26, fontWeight: "700", color: colors.charcoal },
  subtitle: { fontSize: 15, color: colors.muted, marginBottom: spacing.sm, lineHeight: 21 },
  loader: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.ivory },
  card: { backgroundColor: colors.white, borderRadius: 4, padding: spacing.lg, gap: spacing.sm, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  cardTitle: { fontSize: 17, fontWeight: "700", color: colors.charcoal },
  body: { fontSize: 15, color: colors.muted, lineHeight: 21 },
  field: { gap: spacing.xs },
  label: { fontSize: 14, fontWeight: "600", color: colors.charcoal },
  input: { borderWidth: 1, borderColor: "#CFC8B9", backgroundColor: colors.white, paddingHorizontal: spacing.md, paddingVertical: 12, fontSize: 16, color: colors.ink, borderRadius: 2 },
  inputError: { borderColor: colors.danger },
  fieldError: { color: colors.danger, fontSize: 13 },
  hint: { color: colors.muted, fontSize: 13 },
  button: { borderWidth: 1, paddingVertical: 14, alignItems: "center", justifyContent: "center", minHeight: 50, borderRadius: 2 },
  buttonText: { fontSize: 16, fontWeight: "600" },
  notice: { padding: spacing.md, borderRadius: 2 },
  noticeText: { fontSize: 14, lineHeight: 20 },
  badge: { alignSelf: "flex-start", paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: 2 },
  badgeText: { fontSize: 12, fontWeight: "700" },
  row: { flexDirection: "row", justifyContent: "space-between", gap: spacing.md, paddingVertical: spacing.xs },
  rowLabel: { color: colors.muted, fontSize: 14, flexShrink: 0 },
  rowValue: { color: colors.ink, fontSize: 14, fontWeight: "600", textAlign: "right", flexShrink: 1 },
});

// Popup for errors on a form. Shown in the middle of the screen, so the user cannot miss it.
export function ErrorPopup({ message, onClose }: { message: string; onClose: () => void }) {
  return (
    <Modal visible={!!message} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)", alignItems: "center", justifyContent: "center", padding: 24 }}>
        <View style={{ width: "100%", maxWidth: 420, backgroundColor: colors.white, borderRadius: 14, padding: 22, gap: 14 }}>
          <Text style={{ fontSize: 17, fontWeight: "700", color: colors.danger }}>Please check</Text>
          <Text style={{ fontSize: 15, lineHeight: 22, color: colors.ink }}>{message}</Text>
          <PrimaryButton title="OK" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}
