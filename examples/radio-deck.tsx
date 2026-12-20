import { RadioDeck } from "@/components/ui/radio-deck/component";

const PLANS = [
  { value: "edge", label: "Edge Worker", meta: "0.8ms", description: "Stateless global routing." },
  { value: "node", label: "Regional Node", meta: "4.2ms", description: "Dedicated memory pool." }
];

export function Example() {
  return <RadioDeck legend="Runtime target" options={PLANS} defaultValue="edge" />;
}
