import { NavDeck } from "@/components/ui/nav-deck/component";

export function Example() {
  return (
    <NavDeck
      items={[
        {
          id: "product",
          label: "Product",
          links: [
            { title: "Primitives", description: "Accessible UI building blocks." },
            { title: "Tokens", description: "Graphite and porcelain color system." }
          ]
        },
        { id: "pricing", label: "Pricing", href: "#pricing" }
      ]}
    />
  );
}
