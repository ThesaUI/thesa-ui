import { Link } from "@/components/ui/link/component";
import { PortalTrace } from "@/components/ui/link-portal-trace/component";

export function Example() {
  return (
    <Link href="/docs" variant="standalone" effect={<PortalTrace />}>
      Read the documentation
    </Link>
  );
}
