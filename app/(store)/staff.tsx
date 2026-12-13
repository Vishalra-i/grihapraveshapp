import { Screen } from "@/components/ui";
import { StaffPanel } from "@/components/StaffPanel";

export default function StaffScreen() {
  return (
    <Screen title="Staff" subtitle="Add associates to your store and manage their access.">
      <StaffPanel canCreateManager={false} />
    </Screen>
  );
}
