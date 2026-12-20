import { AutosizeTextarea } from "@/components/ui/autosize-textarea/component";

export function Example() {
  return (
    <AutosizeTextarea
      label="Release notes"
      placeholder="Summarize breaking changes and migration steps."
      maxLength={160}
      autoResize
    />
  );
}
