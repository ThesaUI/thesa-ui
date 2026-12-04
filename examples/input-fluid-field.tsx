import { Input } from "@/components/ui/input/component";
import { FluidField } from "@/components/ui/input-fluid-field/component";

export function Example() {
  return (
    <Input label="Email" type="email" effect={<FluidField />} />
  );
}
