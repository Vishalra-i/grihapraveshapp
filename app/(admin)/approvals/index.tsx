import { Stack, useRouter } from "expo-router";
import { TransferList } from "@/components/TransferList";

export default function AdminTransfersScreen() {
  const router = useRouter();
  return (
    <>
      <Stack.Screen options={{ title: "Approvals", headerShown: false }} />
      <TransferList
        defaultFilter="pending"
        onOpen={(id) => router.push({ pathname: "/approvals/[id]", params: { id } })}
      />
    </>
  );
}
