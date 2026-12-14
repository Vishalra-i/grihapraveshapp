import { Link, Slot, Stack, usePathname, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { Guard } from "@/components/Guard";
import { useAuth } from "@/lib/auth";
import { colors, spacing } from "@/lib/theme";

type IconName = React.ComponentProps<typeof Ionicons>["name"];
type NavItem = { href: Href; label: string; icon: IconName };

const NAV: NavItem[] = [
  { href: "/stores", label: "Stores", icon: "business-outline" },
  { href: "/overview", label: "Business overview", icon: "analytics-outline" },
  { href: "/items", label: "Item catalogue", icon: "cube-outline" },
  { href: "/categories", label: "Categories", icon: "grid-outline" },
  { href: "/approvals", label: "Transfer approvals", icon: "swap-horizontal-outline" },
  { href: "/sale-approvals", label: "Sales approvals", icon: "shield-checkmark-outline" },
];

export default function AdminLayout() {
  return (
    <Guard allow={["superadmin"]}>
      {Platform.OS === "web" ? <AdminWebShell /> : (
        <Stack
          screenOptions={{
            headerTintColor: colors.charcoal,
            headerStyle: { backgroundColor: colors.ivory },
            headerShadowVisible: false,
            headerTitleStyle: { fontWeight: "800" },
            contentStyle: { backgroundColor: colors.ivory },
          }}
        />
      )}
    </Guard>
  );
}

function AdminWebShell() {
  const pathname = usePathname();
  const { width } = useWindowDimensions();
  const { user, signOut } = useAuth();
  const desktop = width >= 980;

  return (
    <View style={[webStyles.shell, !desktop && webStyles.shellCompact]}>
      {desktop ? (
        <View style={webStyles.sidebar}>
          <View style={webStyles.brand}>
            <View style={webStyles.brandMark}><Ionicons name="business-outline" size={20} color={colors.white} /></View>
            <View>
              <Text style={webStyles.brandName}>GRIHA PRAVESH</Text>
              <Text style={webStyles.brandCaption}>ADMIN CONSOLE</Text>
            </View>
          </View>
          <View style={webStyles.adminPanel}>
            <Text style={webStyles.panelEyebrow}>ACCESS LEVEL</Text>
            <Text style={webStyles.panelTitle}>Super administrator</Text>
            <Text style={webStyles.panelSub}>Company-wide management</Text>
          </View>
          <Text style={webStyles.navCaption}>MANAGEMENT</Text>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={webStyles.navList}>
            {NAV.map((item) => <AdminNavigationLink key={String(item.href)} item={item} pathname={pathname} />)}
          </ScrollView>
          <View style={webStyles.footer}>
            <Text style={webStyles.userName} numberOfLines={1}>{user?.name ?? "Administrator"}</Text>
            <Pressable onPress={() => void signOut()} style={webStyles.signOut} accessibilityRole="button">
              <Ionicons name="log-out-outline" size={16} color="#D2DCEC" />
              <Text style={webStyles.signOutText}>Sign out</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={webStyles.mobileNavigation}>
          <View style={webStyles.mobileBrand}>
            <View style={webStyles.mobileBrandMark}><Ionicons name="business-outline" size={17} color={colors.white} /></View>
            <Text style={webStyles.mobileBrandName}>GRIHA PRAVESH · ADMIN</Text>
            <Pressable onPress={() => void signOut()} style={webStyles.mobileSignOut} accessibilityRole="button">
              <Ionicons name="log-out-outline" size={19} color="#D2DCEC" />
            </Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={webStyles.mobileNavList}>
            {NAV.map((item) => <AdminNavigationLink key={String(item.href)} item={item} pathname={pathname} compact />)}
          </ScrollView>
        </View>
      )}
      <View style={webStyles.main}><View style={webStyles.mainInner}><Slot /></View></View>
    </View>
  );
}

function AdminNavigationLink({ item, pathname, compact = false }: { item: NavItem; pathname: string; compact?: boolean }) {
  const href = String(item.href);
  const active = pathname === href || pathname.startsWith(`${href}/`);
  return (
    <Link href={item.href} asChild>
      <Pressable accessibilityRole="link" accessibilityState={{ selected: active }} style={({ pressed }) => [
        compact ? webStyles.mobileNavItem : webStyles.navItem,
        active && (compact ? webStyles.mobileNavActive : webStyles.navItemActive),
        pressed && webStyles.pressed,
      ]}>
        <Ionicons name={item.icon} size={18} color={active ? colors.gold : (compact ? "#D0DAE9" : "#A6B5CA")} />
        <Text style={[compact ? webStyles.mobileNavText : webStyles.navText, active && webStyles.navTextActive]}>{item.label}</Text>
      </Pressable>
    </Link>
  );
}

const webStyles = StyleSheet.create({
  shell: { flex: 1, minHeight: "100vh" as never, flexDirection: "row", backgroundColor: colors.ivory },
  shellCompact: { flexDirection: "column" },
  sidebar: { width: 250, flexShrink: 0, minHeight: "100%" as never, backgroundColor: colors.charcoal, padding: spacing.lg, paddingTop: spacing.xl, gap: spacing.lg },
  brand: { flexDirection: "row", alignItems: "center", gap: spacing.sm, borderBottomWidth: 1, borderBottomColor: "#344965", paddingBottom: spacing.lg },
  brandMark: { width: 38, height: 38, borderRadius: 11, backgroundColor: "#2B4162", alignItems: "center", justifyContent: "center" },
  brandName: { color: colors.white, fontSize: 12, fontWeight: "900", letterSpacing: 0.8 },
  brandCaption: { color: "#AFC0D8", fontSize: 8, letterSpacing: 1.2, marginTop: 3, fontWeight: "700" },
  adminPanel: { backgroundColor: "#223754", borderRadius: 12, padding: spacing.md, gap: 5 },
  panelEyebrow: { color: "#AFC0D8", fontSize: 8, fontWeight: "900", letterSpacing: 1 },
  panelTitle: { color: colors.white, fontSize: 13, fontWeight: "900" },
  panelSub: { color: "#C5D2E3", fontSize: 10 },
  navCaption: { color: "#91A5C1", fontSize: 9, fontWeight: "900", letterSpacing: 1.3, marginBottom: -spacing.sm },
  navList: { gap: 5 },
  navItem: { minHeight: 43, flexDirection: "row", alignItems: "center", gap: spacing.md, borderRadius: 10, paddingHorizontal: spacing.md },
  navItemActive: { backgroundColor: "#2A4162" },
  navText: { color: "#D1DBE8", fontSize: 12, fontWeight: "600" },
  navTextActive: { color: colors.white, fontWeight: "800" },
  footer: { marginTop: "auto" as never, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: "#344965", gap: spacing.sm },
  userName: { color: colors.white, fontSize: 11, fontWeight: "800" },
  signOut: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: spacing.sm },
  signOutText: { color: "#D2DCEC", fontSize: 11, fontWeight: "700" },
  mobileNavigation: { backgroundColor: colors.charcoal, paddingTop: spacing.sm },
  mobileBrand: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  mobileBrandMark: { width: 32, height: 32, borderRadius: 9, backgroundColor: "#2B4162", alignItems: "center", justifyContent: "center" },
  mobileBrandName: { color: colors.white, fontSize: 11, fontWeight: "900", letterSpacing: 0.8, flex: 1 },
  mobileSignOut: { padding: spacing.sm },
  mobileNavList: { paddingHorizontal: spacing.md, paddingBottom: spacing.sm, gap: spacing.xs },
  mobileNavItem: { flexDirection: "row", alignItems: "center", gap: 7, borderRadius: 9, paddingHorizontal: 11, paddingVertical: 9, backgroundColor: "#223754" },
  mobileNavActive: { backgroundColor: "#344E72" },
  mobileNavText: { color: "#D0DAE9", fontSize: 10, fontWeight: "700" },
  main: { flex: 1, minWidth: 0, minHeight: "100%" as never },
  mainInner: { flex: 1, width: "100%", maxWidth: 1440, alignSelf: "center" },
  pressed: { opacity: 0.76 },
});
