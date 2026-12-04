import { Select } from "@/components/ui/select/component";
import { SpatialIndex } from "@/components/ui/select-spatial-index/component";

export function Example() {
  return (
    <Select
      label="Fruit"
      options={[{ value: "apple", label: "Apple" }, { value: "lime", label: "Lime" }]}
      effect={<SpatialIndex />}
    />
  );
}
