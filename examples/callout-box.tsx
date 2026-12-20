import { CalloutBox } from "@/components/ui/callout-box/component";

export function Example() {
  return (
    <CalloutBox tone="tip" title="Optimize cold starts" collapsible>
      Bundle static schema maps at build time to keep edge handlers under 12 ms.
    </CalloutBox>
  );
}
