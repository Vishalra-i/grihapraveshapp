import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { Screen } from "@/components/ui";
import { StockList } from "@/components/StockList";

export default function StoreStockScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  return (
    <Screen title="Stock" subtitle="Stock for this store. Tap an item for its history and adjustments.">
      <Stack.Screen options={{ title: "Stock" }} />
      <StockList
        storeId={id}
        onSelect={(row) => router.push({ pathname: "/stores/[id]/stock/[itemId]", params: { id, itemId: row.itemId } })}
      />
    </Screen>
  );
}
