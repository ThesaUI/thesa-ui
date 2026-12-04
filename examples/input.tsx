import { Input } from "@/components/ui/input/component";

export function Example() {
  return (
    <Input label="Email" type="email" name="email" hint="We only use it for receipts." required />
  );
}
