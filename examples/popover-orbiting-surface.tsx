import { Popover } from "@/components/ui/popover/component";
import { OrbitingSurface } from "@/components/ui/popover-orbiting-surface/component";

export function Example() {
  return (
    <Popover label="Share options" trigger={<button type="button">Share</button>} effect={<OrbitingSurface />}>
      <p>Anyone with the link can view.</p>
      <button type="button" data-popover-close="">Done</button>
    </Popover>
  );
}
