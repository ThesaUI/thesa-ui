import { BarMeter } from "@/components/ui/bar-meter/component";

export function Example() {
  return (
    <BarMeter
      variant="starlight"
      unit="%"
      items={[
        { id: "edge", label: "Edge Cache", value: 92, max: 100, tone: "success" },
        { id: "compute", label: "Compute Pool", value: 74, max: 100, tone: "neutral" },
        { id: "queue", label: "Worker Queue", value: 48, max: 100, tone: "warning" }
      ]}
    />
  );
}
