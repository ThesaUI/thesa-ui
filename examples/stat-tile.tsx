import { StatTile } from "@/components/ui/stat-tile/component";

export function Example() {
  return (
    <StatTile
      label="Monthly Recurring Revenue"
      value={148200}
      prefix="$"
      delta="+12.4%"
      trend="up"
      comparison="Compared to $131,850 last month"
    />
  );
}
