import { Switch } from "@/components/ui/switch/component";
import { OrbitToggle } from "@/components/ui/switch-orbit-toggle/component";

export function Example() {
  return (
    <Switch aria-label="Email alerts" effect={<OrbitToggle />} />
  );
}
