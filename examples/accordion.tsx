import { Accordion } from "@/components/ui/accordion/component";

const items = [
  { id: "shipping", title: "Shipping", content: <p>Orders leave within two days.</p> },
  { id: "returns", title: "Returns", content: <p>Return items within 30 days.</p> },
];

export function Example() {
  return <Accordion items={items} defaultValue={["shipping"]} />;
}
