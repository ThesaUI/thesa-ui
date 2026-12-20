import { TocSpy } from "@/components/ui/toc-spy/component";

export function Example() {
  return (
    <TocSpy
      defaultActiveId="architecture"
      items={[
        { id: "architecture", label: "Architecture", depth: 1 },
        { id: "tokens", label: "Design tokens", depth: 2 }
      ]}
    />
  );
}
