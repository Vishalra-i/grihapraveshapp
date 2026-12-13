import { Stack, useLocalSearchParams } from "expo-router";
import { TransferDetail } from "@/components/TransferDetail";

export default function StoreTransferScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <>
      <Stack.Screen options={{ title: "Transfer" }} />
      <TransferDetail id={id} />
    </>
  );
}
