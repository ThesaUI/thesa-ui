import { FoldBox } from "@/components/ui/fold-box/component";

export function Example() {
  return (
    <FoldBox title="Build environment" summary="Node 22 · pnpm 9" badge="Ready" defaultOpen>
      <p>All workspace packages pass strict TypeScript and SSR checks.</p>
    </FoldBox>
  );
}
