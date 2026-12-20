import { DualSlider } from "@/components/ui/dual-slider/component";

export function Example() {
  return <DualSlider label="Frequency Band" defaultValue={[240, 680]} min={100} max={1000} step={20} minGap={80} unit="Hz" variant="prism" />;
}
