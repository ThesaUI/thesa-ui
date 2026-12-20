import { SpotlightGrid } from "@/components/ui/spotlight-grid/component";

export function Example() {
  return (
    <SpotlightGrid
      columns={3}
      items={[
        { id: "edge", eyebrow: "Runtime", title: "Edge Routing", description: "Sub-10 ms dispatch across 40 regions.", meta: "9.2 ms", span: 2 },
        { id: "cache", eyebrow: "Storage", title: "Atomic Cache", description: "Instant invalidation on every deploy.", meta: "99.9%" }
      ]}
    />
  );
}
