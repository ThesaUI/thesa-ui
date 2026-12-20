import { AvatarStack } from "@/components/ui/avatar-stack/component";

export function Example() {
  return (
    <AvatarStack
      items={[
        { id: "1", name: "Nadia K.", initials: "NK", role: "Design", status: "online", tone: "emerald" },
        { id: "2", name: "Marcus T.", initials: "MT", role: "Systems", status: "busy", tone: "gold" }
      ]}
    />
  );
}
