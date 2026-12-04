import { Tabs } from "@/components/ui/tabs/component";

const items = [
  { id: "overview", label: "Overview", content: <p>Project summary.</p> },
  { id: "activity", label: "Activity", content: <p>Recent changes.</p> },
  { id: "billing", label: "Billing", content: <p>Not available.</p>, disabled: true },
];

export function Example() {
  return <Tabs label="Project sections" items={items} defaultValue="overview" />;
}
