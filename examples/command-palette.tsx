import { useState } from "react";
import { CommandPalette } from "@/components/ui/command-palette/component";

export function Example() {
  const [open, setOpen] = useState(false);
  return (
    <CommandPalette
      open={open}
      onOpenChange={setOpen}
      items={[
        { id: "deploy", label: "Deploy production", group: "Workspace", shortcut: "⌘D" },
        { id: "theme", label: "Switch theme", group: "Preferences", shortcut: "⌘J" }
      ]}
    />
  );
}
