import { ComboSelect } from "@/components/ui/combo-select/component";

export function Example() {
  return (
    <ComboSelect
      label="Region"
      options={[{ value: "fra", label: "Frankfurt", meta: "12 ms" }]}
    />
  );
}
