import { PasswordField } from "@/components/ui/password-field/component";

export function Example() {
  return (
    <PasswordField
      label="Account passphrase"
      placeholder="Enter a strong passphrase"
      showStrength
    />
  );
}
