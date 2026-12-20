import { FileDrop } from "@/components/ui/file-drop/component";

export function Example() {
  return (
    <FileDrop
      label="Design assets"
      accept=".png,.svg,.json"
      maxFiles={4}
    />
  );
}
