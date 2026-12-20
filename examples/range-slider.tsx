import { RangeSlider } from "@/components/ui/range-slider/component";

export function Example() {
  return (
    <RangeSlider
      label="Sampling rate"
      variant="prism"
      min={0}
      max={100}
      step={5}
      defaultValue={65}
      unit="%"
      showTicks
    />
  );
}
