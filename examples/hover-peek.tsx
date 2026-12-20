import { HoverPeek } from "@/components/ui/hover-peek/component";

export function Example() {
  return (
    <HoverPeek
      trigger="@claire-lin"
      title="Claire Lin"
      subtitle="Principal Systems Architect"
      status="ONLINE"
      meta="UTC+1 · 14 active reviews"
    >
      Maintains the core token compiler and overlay accessibility specs.
    </HoverPeek>
  );
}
