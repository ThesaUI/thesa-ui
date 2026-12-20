import { useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog/component";

export function Example() {
  const [open, setOpen] = useState(false);
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={setOpen}
      tone="destructive"
      title="Delete workspace"
      description="All environments and deploy history will be removed."
      confirmLabel="Delete"
      requireText="zurich"
    />
  );
}
