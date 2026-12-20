import { FloatMenu } from "@/components/ui/float-menu/component";

export function Example() {
  return (
    <FloatMenu
      trigger="Actions"
      side="bottom"
      align="start"
      items={[
        { id: "edit", label: "Rename file", shortcut: "⌘R" },
        { id: "duplicate", label: "Duplicate", shortcut: "⌘D" },
        { id: "delete", label: "Delete", shortcut: "⌘⌫", separator: true, destructive: true }
      ]}
    />
  );
}
