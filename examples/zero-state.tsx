import { ZeroState } from "@/components/ui/zero-state/component";

export function Example() {
  return (
    <ZeroState
      title="No deployments yet"
      description="Connect a repository to trigger your first automated edge build."
      actionLabel="Connect repository"
      secondaryLabel="Read docs"
    />
  );
}
