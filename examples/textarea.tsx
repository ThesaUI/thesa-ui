import { Textarea } from "@/components/ui/textarea/component";

export function Example() {
  return (
    <Textarea label="Message" name="message" hint="Markdown is not supported." maxLength={280} />
  );
}
