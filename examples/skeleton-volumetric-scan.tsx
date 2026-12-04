import { Skeleton } from "@/components/ui/skeleton/component";
import { VolumetricScan } from "@/components/ui/skeleton-volumetric-scan/component";

export function Example() {
  return <Skeleton shape="card" effect={<VolumetricScan />} />;
}
