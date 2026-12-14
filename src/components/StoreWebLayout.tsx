
import { Link, Slot, usePathname, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import {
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

type NavItem = {
  href: Href;
  label: string;
  icon: React.ComponentProps<typeof Ionicons>["name"];
};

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

export default function StoreWebLayout() {
  return (
    <Guard allow={["storeManager", "associate"]}>
      <StoreWebShell />
    </Guard>
  );
}

function StoreWebShell() {
  const pathname = usePathname();
  const { width } = useWindowDimensions();
  const { user, store, signOut } = useAuth();

  const desktop = width >= 980;

  const items = NAV.filter(
    (item) => item.href !== "/staff" || user?.role === "storeManager"
  );

  const initials =
    user?.name
      ?.trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() ?? "GP";

  return (
    <View style={[styles.shell, !desktop && styles.shellCompact]}>

      {/* DESKTOP SIDEBAR */}
      {desktop ? (
        <View style={styles.sidebar}>

          {/* BRAND */}
          <View style={styles.brand}>
            <View style={styles.brandMark}>
              <Ionicons
                name="business-outline"
                size={20}
                color={colors.white}
              />
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.brandName}>GRIHA PRAVESH</Text>
              <Text style={styles.brandCaption}>
                BUSINESS WORKSPACE
              </Text>
            </View>
          </View>

          {/* CURRENT STORE */}
          <View style={styles.storeBlock}>
            <Text style={styles.storeLabel}>CURRENT STORE</Text>

            <Text style={styles.storeName} numberOfLines={1}>
              {store?.name ?? "Store workspace"}
            </Text>

            <View style={styles.secureRow}>
              <View style={styles.secureDot} />
              <Text style={styles.secureText}>
                Connected workspace
              </Text>
            </View>
          </View>

          {/* NAVIGATION */}
          <Text style={styles.navCaption}>WORKSPACE</Text>

          <ScrollView
            style={styles.navScroll}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.navList}
          >
            {items.map((item) => (
              <NavigationLink
                key={String(item.href)}
                item={item}
                pathname={pathname}
              />
            ))}
          </ScrollView>

          {/* USER PROFILE */}
          <View style={styles.sidebarFooter}>
            <View style={styles.profileRow}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{initials}</Text>
              </View>

              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.profileName} numberOfLines={1}>
                  {user?.name ?? "Team member"}
                </Text>

                <Text style={styles.profileRole}>
                  {user?.role === "storeManager"
                    ? "Store manager"
                    : "Associate"}
                </Text>
              </View>
            </View>

            <Pressable
              onPress={() => void signOut()}
              style={styles.signOut}
              accessibilityRole="button"
            >
              <Ionicons
                name="log-out-outline"
                size={16}
                color="#D2DCEC"
              />

              <Text style={styles.signOutText}>Sign out</Text>
            </Pressable>
          </View>
        </View>
      ) : (

        /* MOBILE / COMPACT WEB NAVIGATION */
        <View style={styles.mobileNavigation}>
          <View style={styles.mobileBrand}>
            <View style={styles.mobileBrandMark}>
              <Ionicons
                name="business-outline"
                size={17}
                color={colors.white}
              />
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.mobileBrandName}>
                GRIHA PRAVESH
              </Text>

              <Text style={styles.mobileStoreName} numberOfLines={1}>
                {store?.name ?? "Business workspace"}
              </Text>
            </View>

            <Pressable
              onPress={() => void signOut()}
              style={styles.mobileSignOut}
              accessibilityRole="button"
            >
              <Ionicons
                name="log-out-outline"
                size={19}
                color="#D2DCEC"
              />
            </Pressable>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.mobileNavList}
          >
            {items.map((item) => (
              <NavigationLink
                key={String(item.href)}
                item={item}
                pathname={pathname}
                compact
              />
            ))}
          </ScrollView>
        </View>
      )}

      {/* MAIN PAGE */}
      <View style={styles.main}>
        <View style={styles.mainInner}>
          <Slot />
        </View>
      </View>
    </View>
  );
}

/* NAVIGATION LINK */

function NavigationLink({
  item,
  pathname,
  compact = false,
}: {
  item: NavItem;
  pathname: string;
  compact?: boolean;
}) {
  const href = String(item.href);

  const active =
    pathname === href || pathname.startsWith(`${href}/`);

  return (
    <Link href={item.href} asChild>
      <Pressable
        accessibilityRole="link"
        accessibilityState={{ selected: active }}
        style={({ pressed }) => [
          compact ? styles.mobileNavItem : styles.navItem,

          active &&
            (compact
              ? styles.mobileNavItemActive
              : styles.navItemActive),

          pressed && styles.pressed,
        ]}
      >
        {/* IMPORTANT: ICON + TEXT IN SAME ROW */}
        <View style={styles.navContent}>
          <Ionicons
            name={item.icon}
            size={18}
            color={
              active
                ? colors.gold
                : compact
                  ? "#D0DAE9"
                  : "#A6B5CA"
            }
          />

          <Text
            numberOfLines={1}
            style={[
              compact ? styles.mobileNavText : styles.navText,
              active && styles.navTextActive,
            ]}
          >
            {item.label}
          </Text>
        </View>

        {/* ACTIVE INDICATOR */}
        {!compact && active ? (
          <View style={styles.activeMark} />
        ) : null}
      </Pressable>
    </Link>
  );
}

/* STYLES */

const styles = StyleSheet.create({

  /* MAIN LAYOUT */

  shell: {
    flex: 1,
    minHeight: "100vh" as never,
    flexDirection: "row",
    backgroundColor: colors.ivory,
  },

  shellCompact: {
    flexDirection: "column",
  },

  /* SIDEBAR */

  sidebar: {
    width: 250,
    flexShrink: 0,
    backgroundColor: colors.charcoal,
    padding: spacing.lg,
    paddingTop: spacing.xl,
    gap: spacing.lg,
    minHeight: "100%" as never,
  },

  /* BRAND */

  brand: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingBottom: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: "#344965",
  },

  brandMark: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: "#2B4162",
    alignItems: "center",
    justifyContent: "center",
  },

  brandName: {
    color: colors.white,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.8,
  },

  brandCaption: {
    color: "#AFC0D8",
    fontSize: 8,
    letterSpacing: 1.2,
    marginTop: 3,
    fontWeight: "700",
  },

  /* STORE DETAILS */

  storeBlock: {
    backgroundColor: "#223754",
    borderRadius: 12,
    padding: spacing.md,
    gap: 5,
  },

  storeLabel: {
    color: "#AFC0D8",
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 1.1,
  },

  storeName: {
    color: colors.white,
    fontSize: 13,
    fontWeight: "800",
  },

  secureRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 3,
  },

  secureDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#4CC38A",
  },

  secureText: {
    color: "#C5D2E3",
    fontSize: 9,
  },

  /* NAVIGATION HEADING */

  navCaption: {
    color: "#91A5C1",
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1.3,
    marginBottom: -spacing.sm,
  },

  navScroll: {
    flex: 1,
    width: "100%",
  },

  navList: {
    flexGrow: 1,
    width: "100%",
    justifyContent: "space-evenly",
    gap: 0,
    paddingVertical: spacing.sm,
    alignItems: "stretch",
  },

  /* DESKTOP NAV ITEM */

  navItem: {
    width: "100%",
    minHeight: 38,
    flexShrink: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    borderRadius: 10,
  },

  navContent: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },

  navItemActive: {
    backgroundColor: "#2A4162",
  },

  navText: {
    flex: 1,
    flexShrink: 1,
    color: "#D1DBE8",
    fontSize: 12,
    fontWeight: "600",
  },

  navTextActive: {
    color: colors.white,
    fontWeight: "800",
  },

  activeMark: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.gold,
  },

  /* PROFILE FOOTER */

  sidebarFooter: {
    marginTop: "auto" as never,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: "#344965",
    gap: spacing.sm,
  },

  profileRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },

  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#3B5273",
    alignItems: "center",
    justifyContent: "center",
  },

  avatarText: {
    color: colors.white,
    fontSize: 10,
    fontWeight: "900",
  },

  profileName: {
    color: colors.white,
    fontSize: 11,
    fontWeight: "800",
  },

  profileRole: {
    color: "#AFC0D8",
    fontSize: 10,
    marginTop: 2,
  },

  signOut: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
  },

  signOutText: {
    color: "#D2DCEC",
    fontSize: 11,
    fontWeight: "700",
  },

  /* MOBILE HEADER */

  mobileNavigation: {
    backgroundColor: colors.charcoal,
    paddingTop: spacing.sm,
  },

  mobileBrand: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },

  mobileBrandMark: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: "#2B4162",
    alignItems: "center",
    justifyContent: "center",
  },

  mobileBrandName: {
    color: colors.white,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.8,
  },

  mobileStoreName: {
    color: "#B9C8DC",
    fontSize: 10,
    marginTop: 2,
  },

  mobileSignOut: {
    padding: spacing.sm,
  },

  mobileNavList: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
    gap: spacing.xs,
  },

  /* MOBILE NAV ITEM */

  mobileNavItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    borderRadius: 9,
    paddingHorizontal: 11,
    paddingVertical: 9,
    backgroundColor: "#223754",
  },

  mobileNavItemActive: {
    backgroundColor: "#344E72",
  },

  mobileNavText: {
    color: "#D0DAE9",
    fontSize: 10,
    fontWeight: "700",
  },

  /* MAIN CONTENT */

  main: {
    flex: 1,
    minWidth: 0,
    minHeight: "100%" as never,
  },

  mainInner: {
    flex: 1,
    width: "100%",
    maxWidth: 1440,
    alignSelf: "center",
  },

  pressed: {
    opacity: 0.76,
  },
});
