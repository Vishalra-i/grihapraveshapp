import { Pressable, ScrollView, StyleSheet, Text } from "react-native";
import { colors, spacing } from "@/lib/theme";

// Single-choice chip row. Scrolls sideways when there are many options.
export function Chips<T extends string>({ options, value, onChange }: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={[styles.chip, active ? styles.active : null]}
          >
            <Text style={[styles.text, active ? styles.activeText : null]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: spacing.sm, paddingVertical: spacing.xs },
  chip: { borderWidth: 1, borderColor: colors.line, paddingHorizontal: spacing.md, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.white },
  active: { backgroundColor: colors.charcoal, borderColor: colors.charcoal },
  text: { fontSize: 12, fontWeight: "700", color: colors.muted },
  activeText: { color: colors.white },
});
