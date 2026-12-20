import { FieldLabel } from "@/components/ui/field-label/component";

export function Example() {
  return (
    <FieldLabel htmlFor="api-token" required badge="AES-256">
      Signing secret
    </FieldLabel>
  );
}
