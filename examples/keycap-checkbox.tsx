import { KeycapCheckbox } from "@/components/ui/keycap-checkbox/component";

export function Example() {
  return (
    <KeycapCheckbox
      label="Enforce signed commits"
      description="Require verified GPG signatures on protected branches."
      defaultChecked
    />
  );
}
