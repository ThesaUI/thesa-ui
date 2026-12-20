import { NumberTicker } from "@/components/ui/number-ticker/component";

export function Example() {
  return <NumberTicker value={1248.4} prefix="$" decimals={2} tone="success" />;
}
