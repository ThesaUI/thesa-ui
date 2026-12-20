import { useState } from "react";
import { SidePanel } from "@/components/ui/side-panel/component";

export function Example() {
  const [open, setOpen] = useState(false);
  return (
    <SidePanel
      open={open}
      onOpenChange={setOpen}
      side="right"
      title="Deployment settings"
      description="Configure region routing and build hooks."
    >
      <p>Panel body content.</p>
    </SidePanel>
  );
}
