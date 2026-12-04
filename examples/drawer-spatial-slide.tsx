import { Drawer } from "@/components/ui/drawer/component";
import { SpatialSlide } from "@/components/ui/drawer-spatial-slide/component";

export function Example() {
  return (
    <Drawer title="Details" trigger="Open details" effect={<SpatialSlide />}>
      <p>Panel content.</p>
    </Drawer>
  );
}
