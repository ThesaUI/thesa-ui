import { ExpandPanel } from "@/components/ui/expand-panel/component";

export function Example() {
  return (
    <ExpandPanel
      variant="cards"
      iconStyle="plus"
      defaultValue={["a"]}
      items={[
        { id: "a", title: "Deployment window", meta: "60s", content: "Rolling health checks verify every edge node." },
        { id: "b", title: "Audit retention", meta: "90d", content: "Signed snapshots remain immutable for ninety days." }
      ]}
    />
  );
}
