import { Badge } from "@/components/ui/badge/component";
import { MaterialStamp } from "@/components/ui/badge-material-stamp/component";

export function Example() {
  return (
    <Badge status="success" effect={<MaterialStamp />}>
      Published
    </Badge>
  );
}
