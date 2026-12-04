import { Accordion } from "@/components/ui/accordion/component";
import { LayeredAperture } from "@/components/ui/accordion-layered-aperture/component";

const items = [
  { id: "shipping", title: "Shipping", content: <p>Orders leave within two days.</p> },
  { id: "returns", title: "Returns", content: <p>Return items within 30 days.</p> },
];

export function Example() {
  return <Accordion items={items} defaultValue={["shipping"]} effect={<LayeredAperture />} />;
}
