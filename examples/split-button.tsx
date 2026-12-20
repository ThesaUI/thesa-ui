import { SplitButton } from "@/components/ui/split-button/component";

export function Example() {
  return (
    <SplitButton
      label="Deploy Release"
      onPrimaryClick={() => {}}
      items={[
        { id: "staging", label: "Deploy to Staging", shortcut: "⌘S" },
        { id: "rollback", label: "Rollback Build", destructive: true }
      ]}
    />
  );
}
