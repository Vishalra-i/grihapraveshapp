import { Link, Slot, Tabs, usePathname, type Href } from "expo-router";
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
  { href: "/dashboard", label: "Dashboard", icon: "grid-outline" },
  { href: "/sales", label: "Sales & invoices", icon: "receipt-outline" },
  { href: "/inventory", label: "Inventory", icon: "cube-outline" },
  { href: "/purchases", label: "Purchases", icon: "cart-outline" },
  { href: "/transfers", label: "Stock transfers", icon: "swap-horizontal-outline" },
  { href: "/customers", label: "Customers", icon: "people-outline" },
  { href: "/staff", label: "Staff", icon: "person-add-outline" },
  { href: "/profile", label: "Account", icon: "person-circle-outline" },
];

function tab(icon: IconName) {
  return ({ color, size }: { color: unknown; size: number }) => (
    <Ionicons name={icon} color={color as string} size={size} />
  );
}

export default function StoreLayout() {
  return (
    <Guard allow={["storeManager", "associate"]}>
      {Platform.OS === "web" ? <StoreWebShell /> : <StoreTabs />}
    </Guard>
  );
}

function StoreTabs() {
  const { user } = useAuth();
  const isManager = user?.role === "storeManager";

  return (
    <Tabs
      screenOptions={{
        headerTintColor: colors.charcoal,
        headerStyle: { backgroundColor: colors.ivory },
        headerShadowVisible: false,
        tabBarActiveTintColor: colors.gold,
        tabBarInactiveTintColor: colors.stone,
        tabBarLabelStyle: { fontSize: 10, fontWeight: "700" },
        tabBarItemStyle: { paddingVertical: 4 },
        tabBarStyle: { backgroundColor: colors.white, borderTopColor: colors.line, borderTopWidth: 1, paddingTop: 5 },
      }}
    >
      <Tabs.Screen name="dashboard" options={{ title: "Dashboard", tabBarIcon: tab("grid-outline") }} />
      <Tabs.Screen name="inventory" options={{ title: "Inventory", tabBarIcon: tab("cube-outline"), headerShown: false }} />
      <Tabs.Screen name="transfers" options={{ title: "Transfers", tabBarIcon: tab("swap-horizontal-outline"), headerShown: false }} />
      <Tabs.Screen name="sales" options={{ title: "Sales", tabBarIcon: tab("receipt-outline"), headerShown: false }} />
      <Tabs.Screen name="purchases" options={{ title: "Purchases", tabBarIcon: tab("cart-outline"), headerShown: false }} />
      {/* Customers open from the Sales screen, so they do not get a tab of their own. */}
      <Tabs.Screen name="customers" options={{ href: null, headerShown: false }} />
      {/* Staff management is for store managers only. Associates do not see this tab. */}
      <Tabs.Screen name="staff" options={{ title: "Staff", tabBarIcon: tab("people-outline"), href: isManager ? undefined : null }} />
      <Tabs.Screen name="profile" options={{ title: "Profile", tabBarIcon: tab("person-circle-outline") }} />
    </Tabs>
  );
}

function StoreWebShell() {
  const pathname = usePathname();
  const { width } = useWindowDimensions();
  const { user, store, signOut } = useAuth();
  const desktop = width >= 980;
  const items = NAV.filter((item) => item.href !== "/staff" || user?.role === "storeManager");
  const initials = user?.name?.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() ?? "GP";

  return (
    <View style={[webStyles.shell, !desktop && webStyles.shellCompact]}>
      {desktop ? (
        <View style={webStyles.sidebar}>
          <View style={webStyles.brand}>
            <View style={webStyles.brandMark}><Ionicons name="business-outline" size={20} color={colors.white} /></View>
            <View style={{ flex: 1 }}>
              <Text style={webStyles.brandName}>GRIHA PRAVESH</Text>
              <Text style={webStyles.brandCaption}>BUSINESS WORKSPACE</Text>
            </View>
          </View>
          <View style={webStyles.storeBlock}>
            <Text style={webStyles.storeLabel}>CURRENT STORE</Text>
            <Text style={webStyles.storeName} numberOfLines={1}>{store?.name ?? "Store workspace"}</Text>
            <View style={webStyles.secureRow}><View style={webStyles.secureDot} /><Text style={webStyles.secureText}>Connected workspace</Text></View>
          </View>
          <Text style={webStyles.navCaption}>WORKSPACE</Text>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={webStyles.navList}>
            {items.map((item) => <StoreNavigationLink key={String(item.href)} item={item} pathname={pathname} />)}
          </ScrollView>
          <View style={webStyles.sidebarFooter}>
            <View style={webStyles.profileRow}>
              <View style={webStyles.avatar}><Text style={webStyles.avatarText}>{initials}</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={webStyles.profileName} numberOfLines={1}>{user?.name ?? "Team member"}</Text>
                <Text style={webStyles.profileRole}>{user?.role === "storeManager" ? "Store manager" : "Associate"}</Text>
              </View>
            </View>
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
            <View style={{ flex: 1 }}>
              <Text style={webStyles.mobileBrandName}>GRIHA PRAVESH</Text>
              <Text style={webStyles.mobileStoreName} numberOfLines={1}>{store?.name ?? "Business workspace"}</Text>
            </View>
            <Pressable onPress={() => void signOut()} style={webStyles.mobileSignOut} accessibilityRole="button">
              <Ionicons name="log-out-outline" size={19} color="#D2DCEC" />
            </Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={webStyles.mobileNavList}>
            {items.map((item) => <StoreNavigationLink key={String(item.href)} item={item} pathname={pathname} compact />)}
          </ScrollView>
        </View>
      )}
      <View style={webStyles.main}>
        <View style={webStyles.mainInner}><Slot /></View>
      </View>
    </View>
  );
}

function StoreNavigationLink({ item, pathname, compact = false }: { item: NavItem; pathname: string; compact?: boolean }) {
  const href = String(item.href);
  const active = pathname === href || pathname.startsWith(`${href}/`);
  return (
    <Link href={item.href} asChild>
      <Pressable accessibilityRole="link" accessibilityState={{ selected: active }} style={({ pressed }) => [
        compact ? webStyles.mobileNavItem : webStyles.navItem,
        active && (compact ? webStyles.mobileNavItemActive : webStyles.navItemActive),
        pressed && webStyles.pressed,
      ]}>
        <Ionicons name={item.icon} size={18} color={active ? colors.gold : (compact ? "#D0DAE9" : "#A6B5CA")} />
        <Text style={[compact ? webStyles.mobileNavText : webStyles.navText, active && webStyles.navTextActive]}>{item.label}</Text>
        {!compact && active ? <View style={webStyles.activeMark} /> : null}
      </Pressable>
    </Link>
  );
}

const webStyles = StyleSheet.create({
  shell: { flex: 1, minHeight: "100vh" as never, flexDirection: "row", backgroundColor: colors.ivory },
  shellCompact: { flexDirection: "column" },
  sidebar: { width: 250, flexShrink: 0, backgroundColor: colors.charcoal, padding: spacing.lg, paddingTop: spacing.xl, gap: spacing.lg, minHeight: "100%" as never },
  brand: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingBottom: spacing.lg, borderBottomWidth: 1, borderBottomColor: "#344965" },
  brandMark: { width: 38, height: 38, borderRadius: 11, backgroundColor: "#2B4162", alignItems: "center", justifyContent: "center" },
  brandName: { color: colors.white, fontSize: 12, fontWeight: "900", letterSpacing: 0.8 },
  brandCaption: { color: "#AFC0D8", fontSize: 8, letterSpacing: 1.2, marginTop: 3, fontWeight: "700" },
  storeBlock: { backgroundColor: "#223754", borderRadius: 12, padding: spacing.md, gap: 5 },
  storeLabel: { color: "#AFC0D8", fontSize: 8, fontWeight: "800", letterSpacing: 1.1 },
  storeName: { color: colors.white, fontSize: 13, fontWeight: "800" },
  secureRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 3 },
  secureDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#4CC38A" },
  secureText: { color: "#C5D2E3", fontSize: 9 },
  navCaption: { color: "#91A5C1", fontSize: 9, fontWeight: "900", letterSpacing: 1.3, marginBottom: -spacing.sm },
  navList: { gap: 5, paddingBottom: spacing.md },
  navItem: { minHeight: 43, flexDirection: "row", alignItems: "center", gap: spacing.md, borderRadius: 10, paddingHorizontal: spacing.md },
  navItemActive: { backgroundColor: "#2A4162" },
  navText: { color: "#D1DBE8", fontSize: 12, fontWeight: "600", flex: 1 },
  navTextActive: { color: colors.white, fontWeight: "800" },
  activeMark: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.gold },
  sidebarFooter: { marginTop: "auto" as never, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: "#344965", gap: spacing.sm },
  profileRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  avatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: "#3B5273", alignItems: "center", justifyContent: "center" },
  avatarText: { color: colors.white, fontSize: 10, fontWeight: "900" },
  profileName: { color: colors.white, fontSize: 11, fontWeight: "800" },
  profileRole: { color: "#AFC0D8", fontSize: 10, marginTop: 2 },
  signOut: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  signOutText: { color: "#D2DCEC", fontSize: 11, fontWeight: "700" },
  mobileNavigation: { backgroundColor: colors.charcoal, paddingTop: spacing.sm },
  mobileBrand: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  mobileBrandMark: { width: 32, height: 32, borderRadius: 9, backgroundColor: "#2B4162", alignItems: "center", justifyContent: "center" },
  mobileBrandName: { color: colors.white, fontSize: 11, fontWeight: "900", letterSpacing: 0.8 },
  mobileStoreName: { color: "#B9C8DC", fontSize: 10, marginTop: 2 },
  mobileSignOut: { padding: spacing.sm },
  mobileNavList: { paddingHorizontal: spacing.md, paddingBottom: spacing.sm, gap: spacing.xs },
  mobileNavItem: { flexDirection: "row", alignItems: "center", gap: 7, borderRadius: 9, paddingHorizontal: 11, paddingVertical: 9, backgroundColor: "#223754" },
  mobileNavItemActive: { backgroundColor: "#344E72" },
  mobileNavText: { color: "#D0DAE9", fontSize: 10, fontWeight: "700" },
  main: { flex: 1, minWidth: 0, minHeight: "100%" as never },
  mainInner: { flex: 1, width: "100%", maxWidth: 1440, alignSelf: "center" },
  pressed: { opacity: 0.76 },
});
