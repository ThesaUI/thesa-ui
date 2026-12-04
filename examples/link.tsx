import { Link } from "@/components/ui/link/component";

export function Example() {
  return (
    <p>
      Every release is recorded in the <Link href="/changelog">changelog</Link>.{" "}
      <Link href="https://example.com" variant="standalone" external>
        View the source
      </Link>
    </p>
  );
}
