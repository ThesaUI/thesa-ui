import { ContextSheet } from "@/components/ui/context-sheet/component";

export function Example() {
  return (
    <ContextSheet
      items={[
        { id: "copy", label: "Copy link", shortcut: "⌘C", group: "edit" },
        { id: "archive", label: "Archive file", shortcut: "⌘⌫", group: "danger", destructive: true },
      ]}
    >
      <p>Right-click anywhere on this canvas or press Shift+F10.</p>
    </ContextSheet>
  );
}
