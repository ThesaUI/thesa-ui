import { SlideDeck } from "@/components/ui/slide-deck/component";

export function Example() {
  return (
    <SlideDeck
      slides={[
        { id: "one", title: "Surface Depth", badge: "01", visual: <div>Slide 1</div> },
        { id: "two", title: "Motion Curves", badge: "02", visual: <div>Slide 2</div> }
      ]}
    />
  );
}
