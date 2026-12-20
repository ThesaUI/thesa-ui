import { TimePicker } from "@/components/ui/time-picker/component";

export function Example() {
  return <TimePicker label="Standup" defaultValue="09:30" format="12h" minuteStep={5} />;
}
