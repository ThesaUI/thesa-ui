import { Checkbox, CheckboxGroup } from "@/components/ui/checkbox/component";

export function Example() {
  return (
    <CheckboxGroup legend="Notifications">
      <Checkbox label="Email" description="One summary a day." name="email" defaultChecked />
      <Checkbox label="SMS" name="sms" onCheckedChange={(checked) => console.log(checked)} />
    </CheckboxGroup>
  );
}
