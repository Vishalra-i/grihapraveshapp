import { Stack, useLocalSearchParams } from "expo-router";
import { ItemStockScreen } from "@/components/ItemStockScreen";

export default function StoreItemStockScreen() {
  const { id, itemId } = useLocalSearchParams<{ id: string; itemId: string }>();
  return (
    <>
      <Stack.Screen options={{ title: "Item" }} />
      <ItemStockScreen itemId={itemId} storeId={id} />
    </>
  );
}
