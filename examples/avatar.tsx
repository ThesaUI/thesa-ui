import { Avatar, AvatarGroup } from "@/components/ui/avatar/component";

export function Example() {
  return (
    <AvatarGroup label="Project team">
      <Avatar name="Ada Lovelace" presence="online" />
      <Avatar name="Alan Turing" presence="away" size="md" />
    </AvatarGroup>
  );
}
