import { Badge } from "@/components/ui/badge/component";

export function Example() {
  return (
    <>
      <Badge status="success">Published</Badge>
      <Badge status="danger" count={3} role="status">
        Alerts
      </Badge>
    </>
  );
}
