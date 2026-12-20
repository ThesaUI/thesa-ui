import { TextField } from "@/components/ui/text-field/component";

export function Example() {
  return (
    <TextField
      label="Workspace handle"
      prefix="thesa.dev/"
      placeholder="north-studio"
      clearable
    />
  );
}
