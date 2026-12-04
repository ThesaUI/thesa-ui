import { Tooltip } from "@/components/ui/tooltip/component";

export function Example() {
  return (
    <Tooltip content="Copy link" side="bottom">
      <button type="button">Copy</button>
    </Tooltip>
  );
}
