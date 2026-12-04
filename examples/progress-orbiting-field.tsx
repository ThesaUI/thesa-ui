import { Progress } from "@/components/ui/progress/component";
import { OrbitingProgressField } from "@/components/ui/progress-orbiting-field/component";

export function Example() {
  return <Progress label="Rendering" shape="circular" value={65} effect={<OrbitingProgressField />} />;
}
