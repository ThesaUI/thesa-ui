import { TagField } from "@/components/ui/tag-field/component";

export function Example() {
  return (
    <TagField
      label="Release labels"
      defaultTags={["design-system", "v2.4"]}
      maxTags={6}
    />
  );
}
