import { RingGauge } from "@/components/ui/ring-gauge/component";

export function Example() {
  return (
    <RingGauge
      value={78}
      label="Compute"
      unit="%"
      tone="success"
      variant="starlight"
      size="md"
    />
  );
}
