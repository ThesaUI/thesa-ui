import { ToggleSwitch } from "@/components/ui/toggle-switch/component";

export function Example() {
  return (
    <ToggleSwitch
      label="Strict rate limiting"
      description="Reject burst traffic above 120 requests per second."
      defaultChecked
    />
  );
}
