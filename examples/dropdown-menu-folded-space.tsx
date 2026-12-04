import { DropdownMenu, type DropdownMenuEntry } from "@/components/ui/dropdown-menu/component";
import { FoldedSpace } from "@/components/ui/dropdown-menu-folded-space/component";

const items: DropdownMenuEntry[] = [
  { id: "rename", label: "Rename", shortcut: "R" },
  { id: "docs", label: "Documentation", href: "/docs" },
  { type: "separator", id: "sep" },
  { id: "delete", label: "Delete", destructive: true },
];

export function Example() {
  return <DropdownMenu label="Actions" items={items} onSelect={(id) => console.log(id)} effect={<FoldedSpace />} />;
}
