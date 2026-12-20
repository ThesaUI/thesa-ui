import { DockBar } from "@/components/ui/dock-bar/component";

export function Example() {
  return (
    <DockBar
      defaultActiveId="canvas"
      items={[
        { id: "canvas", label: "Canvas", icon: <span>C</span> },
        { id: "tokens", label: "Tokens", icon: <span>T</span> }
      ]}
    />
  );
}
