import { Checkbox } from "@/components/ui/checkbox/component";
import { ParticleAssembly } from "@/components/ui/checkbox-particle-assembly/component";

export function Example() {
  return (
    <Checkbox label="Accept terms" effect={<ParticleAssembly />} />
  );
}
