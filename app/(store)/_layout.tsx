import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Platform } from "react-native";
import { Guard } from "@/components/Guard";
import StoreWebLayout from "@/components/StoreWebLayout";
import { useAuth } from "@/lib/auth";
import { colors } from "@/lib/theme";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

function tab(icon: IconName) {
  return ({ color, size }: { color: unknown; size: number }) => (
    <Ionicons name={icon} color={color as string} size={size} />
  );
}

export default function StoreLayout() {
  if (Platform.OS === "web") return <StoreWebLayout />;

  return (
    <Guard allow={["storeManager", "associate"]}>
      <StoreTabs />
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
        tabBarStyle: {
          backgroundColor: colors.white,
          borderTopColor: colors.line,
          borderTopWidth: 1,
          paddingTop: 5,
        },
      }}
    >
      <Tabs.Screen name="dashboard" options={{ title: "Dashboard", tabBarIcon: tab("grid-outline") }} />
      <Tabs.Screen name="inventory" options={{ title: "Inventory", tabBarIcon: tab("cube-outline"), headerShown: false }} />
      <Tabs.Screen name="transfers" options={{ title: "Transfers", tabBarIcon: tab("swap-horizontal-outline"), headerShown: false }} />
      <Tabs.Screen name="sales" options={{ title: "Sales", tabBarIcon: tab("receipt-outline"), headerShown: false }} />
      <Tabs.Screen name="purchases" options={{ title: "Purchases", tabBarIcon: tab("cart-outline"), headerShown: false }} />
      <Tabs.Screen name="customers" options={{ href: null, headerShown: false }} />
      <Tabs.Screen name="staff" options={{ title: "Staff", tabBarIcon: tab("people-outline"), href: isManager ? undefined : null }} />
      <Tabs.Screen name="profile" options={{ title: "Profile", tabBarIcon: tab("person-circle-outline") }} />
    </Tabs>
  );
}
