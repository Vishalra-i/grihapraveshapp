import { Stack, useLocalSearchParams } from "expo-router";
import { TransferDetail } from "@/components/TransferDetail";

export default function AdminTransferScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <>
      <Stack.Screen options={{ title: "Review transfer" }} />
      <TransferDetail id={id} />
    </>
  );
}
