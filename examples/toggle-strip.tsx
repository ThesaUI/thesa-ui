import { ToggleStrip } from "@/components/ui/toggle-strip/component";

export function Example() {
  return (
    <ToggleStrip
      type="single"
      defaultValue="left"
      items={[
        { id: "left", label: "Left" },
        { id: "center", label: "Center" },
        { id: "right", label: "Right" }
      ]}
    />
  );
}
