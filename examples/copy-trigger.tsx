import { CopyTrigger } from "@/components/ui/copy-trigger/component";

export function Example() {
  return (
    <CopyTrigger value="pnpm add @thesa/core" label="Copy" copiedLabel="Copied" />
  );
}
