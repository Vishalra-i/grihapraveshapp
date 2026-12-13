import { Stack, useLocalSearchParams } from "expo-router";
import { ItemStockScreen } from "@/components/ItemStockScreen";

export default function StoreItemScreen() {
  const { itemId } = useLocalSearchParams<{ itemId: string }>();
  return (
    <>
      <Stack.Screen options={{ title: "Item" }} />
      <ItemStockScreen itemId={itemId} />
    </>
  );
}
