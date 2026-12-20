import { AnchorPills } from "@/components/ui/anchor-pills/component";

export function Example() {
  return (
    <AnchorPills
      defaultValue="all"
      items={[
        { id: "all", label: "All", count: 42 },
        { id: "navigation", label: "Navigation", count: 9 }
      ]}
    />
  );
}
