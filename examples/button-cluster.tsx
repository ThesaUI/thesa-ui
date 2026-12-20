import { ButtonCluster } from "@/components/ui/button-cluster/component";

export function Example() {
  return (
    <ButtonCluster
      items={[
        { id: "day", label: "Day", active: true },
        { id: "week", label: "Week" },
        { id: "month", label: "Month" }
      ]}
    />
  );
}
