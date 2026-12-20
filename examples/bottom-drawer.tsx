import { BottomDrawer } from "@/components/ui/bottom-drawer/component";

export function Example() {
  return (
    <BottomDrawer open title="Share link" description="Anyone with the link can view.">
      <p>Copy the workspace URL or invite teammates.</p>
    </BottomDrawer>
  );
}
