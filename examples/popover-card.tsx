import { PopoverCard } from "@/components/ui/popover-card/component";

export function Example() {
  return (
    <PopoverCard trigger="Deploy settings" title="Deploy settings" side="bottom" align="start">
      Production deploys require one approval.
    </PopoverCard>
  );
}
