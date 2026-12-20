import { ColorSwatch } from "@/components/ui/color-swatch/component";

export function Example() {
  return (
    <ColorSwatch
      label="Surface Finish"
      defaultValue="cobalt"
      options={[
        { value: "obsidian", label: "Obsidian", swatch: "hsl(222 18% 16%)" },
        { value: "cobalt", label: "Cobalt", swatch: "hsl(216 78% 52%)" },
        { value: "amber", label: "Amber", swatch: "hsl(38 88% 56%)" },
      ]}
    />
  );
}
