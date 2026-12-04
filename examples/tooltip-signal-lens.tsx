import { Tooltip } from "@/components/ui/tooltip/component";
import { SignalLens } from "@/components/ui/tooltip-signal-lens/component";

export function Example() {
  return (
    <Tooltip content="Copy link" effect={<SignalLens />}>
      <button type="button">Copy</button>
    </Tooltip>
  );
}
