import { Stack } from "expo-router";
import { NewTransferForm } from "@/components/NewTransferForm";

export default function NewTransferScreen() {
  return (
    <>
      <Stack.Screen options={{ title: "New transfer" }} />
      <NewTransferForm />
    </>
  );
}
