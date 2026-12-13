import { useState } from "react";
import { Stack, useRouter } from "expo-router";
import { useAuth } from "@/lib/auth";
import type { StockRow } from "@/lib/inventory";
import { Screen } from "@/components/ui";
import { StockList } from "@/components/StockList";

export default function InventoryScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [refreshKey] = useState(0);

  return (
    <Screen title="Inventory" subtitle={user?.role === "storeManager" ? "Tap an item to adjust stock or set its alert level." : "Tap an item to see its stock history."}>
      <Stack.Screen options={{ title: "Inventory", headerShown: false }} />
      <StockList
        refreshKey={refreshKey}
        onSelect={(row: StockRow) => router.push({ pathname: "/inventory/[itemId]", params: { itemId: row.itemId } })}
      />
    </Screen>
  );
}
