import { DataList } from "@/components/ui/data-list/component";

export function Example() {
  return (
    <DataList
      selectable
      columns={[
        { key: "service", label: "Service", sortable: true },
        { key: "region", label: "Region", sortable: true },
        { key: "latency", label: "p95", align: "right", sortable: true }
      ]}
      rows={[
        { id: "edge", cells: { service: "Edge Router", region: "us-east-1", latency: "14 ms" } },
        { id: "auth", cells: { service: "Auth Gateway", region: "eu-west-1", latency: "22 ms" } }
      ]}
    />
  );
}
