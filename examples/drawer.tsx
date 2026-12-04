import { Drawer } from "@/components/ui/drawer/component";

export function Example() {
  return (
    <Drawer title="Filters" description="Narrow the list." trigger="Open filters" side="right" footer={<button type="button">Apply</button>}>
      <p>Filter controls go here.</p>
    </Drawer>
  );
}
