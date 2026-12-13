import { Stack, useRouter } from "expo-router";
import { useAuth } from "@/lib/auth";
import { PrimaryButton } from "@/components/ui";
import { TransferList } from "@/components/TransferList";

export default function StoreTransfersScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const canRequest = user?.role === "storeManager";

  return (
    <>
      <Stack.Screen options={{ title: "Transfers", headerShown: false }} />
      <TransferList
        onOpen={(id) => router.push({ pathname: "/transfers/[id]", params: { id } })}
        headerAction={canRequest ? <PrimaryButton title="Request a transfer" onPress={() => router.push("/transfers/new")} /> : null}
      />
    </>
  );
}
