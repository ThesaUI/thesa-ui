import { TabRail } from "@/components/ui/tab-rail/component";

export function Example() {
  return (
    <TabRail variant="pill" items={[{ value: "overview", label: "Overview", badge: "3", content: <p>System nominal.</p> }]} />
  );
}
