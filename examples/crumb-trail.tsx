import { CrumbTrail } from "@/components/ui/crumb-trail/component";

export function Example() {
  return (
    <CrumbTrail separator="chevron" maxItems={4} items={[{ label: "Workspace", href: "#" }, { label: "Telemetry" }]} />
  );
}
