import { Avatar } from "@/components/ui/avatar/component";
import { OrbitHalo } from "@/components/ui/avatar-orbit-halo/component";

export function Example() {
  return <Avatar name="Ada Lovelace" presence="online" size="lg" effect={<OrbitHalo />} />;
}
