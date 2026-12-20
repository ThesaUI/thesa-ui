import { SearchBox } from "@/components/ui/search-box/component";

export function Example() {
  return (
    <SearchBox
      placeholder="Search components, docs, or tokens..."
      shortcut="⌘K"
      clearable
    />
  );
}
