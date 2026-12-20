import { PulseSkeleton } from "@/components/ui/pulse-skeleton/component";

export function Example() {
  return <PulseSkeleton preset="card" lines={3} label="Loading project summary" />;
}
