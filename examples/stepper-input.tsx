import { StepperInput } from "@/components/ui/stepper-input/component";

export function Example() {
  return (
    <StepperInput label="Aperture" defaultValue={2.8} min={1.4} max={16} step={0.2} unit="f" />
  );
}
