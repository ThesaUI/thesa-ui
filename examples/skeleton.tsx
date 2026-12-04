import { Skeleton } from "@/components/ui/skeleton/component";

export function Example({ name }: { name?: string }) {
  return (
    <Skeleton shape="card" state={name ? "loaded" : "loading"}>
      <p>{name}</p>
    </Skeleton>
  );
}
