import { MentionInput } from "@/components/ui/mention-input/component";

export function Example() {
  return (
    <MentionInput
      label="Assign Reviewers"
      suggestions={[
        { id: "1", handle: "mira", name: "Mira Vance", role: "Design" },
        { id: "2", handle: "devon", name: "Devon Park", role: "Systems" },
      ]}
    />
  );
}
