import { MenuStrip } from "@/components/ui/menu-strip/component";

export function Example() {
  return (
    <MenuStrip
      menus={[
        {
          id: "file",
          label: "File",
          items: [
            { id: "new", label: "New Document", shortcut: "⌘N" },
            { id: "save", label: "Save Snapshot", shortcut: "⌘S" }
          ]
        }
      ]}
    />
  );
}
