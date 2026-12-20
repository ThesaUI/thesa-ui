import { FormField } from "@/components/ui/form-field/component";

export function Example() {
  return (
    <FormField
      label="Deployment slug"
      htmlFor="deploy-slug"
      description="Lowercase letters, numbers, and hyphens."
      required
    >
      <input id="deploy-slug" placeholder="north-edge" />
    </FormField>
  );
}
