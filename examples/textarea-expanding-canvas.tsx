import { Textarea } from "@/components/ui/textarea/component";
import { ExpandingCanvas } from "@/components/ui/textarea-expanding-canvas/component";

export function Example() {
  return (
    <Textarea label="Message" effect={<ExpandingCanvas />} />
  );
}
