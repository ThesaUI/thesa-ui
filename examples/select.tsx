import { Select } from "@/components/ui/select/component";

export function Example() {
  return (
    <Select
      label="Fruit"
      name="fruit"
      options={[
        { value: "apple", label: "Apple" },
        { label: "Citrus", options: [{ value: "lime", label: "Lime" }, { value: "yuzu", label: "Yuzu", disabled: true }] },
      ]}
      onValueChange={(value) => console.log(value)}
    />
  );
}
