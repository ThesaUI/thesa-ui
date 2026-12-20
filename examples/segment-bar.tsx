import { SegmentBar } from "@/components/ui/segment-bar/component";

export function Example() {
  return (
    <SegmentBar ariaLabel="Environment" items={[{ value: "live", label: "Live", count: 12 }, { value: "stage", label: "Staging", count: 4 }]} />
  );
}
