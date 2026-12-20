import { NativePicker } from "@/components/ui/native-picker/component";

export function Example() {
  return (
    <NativePicker
      label="Compute region"
      defaultValue="fra1"
      options={[
        { value: "iad1", label: "Washington, D.C. (iad1)" },
        { value: "fra1", label: "Frankfurt (fra1)" },
        { value: "sin1", label: "Singapore (sin1)" },
      ]}
    />
  );
}
