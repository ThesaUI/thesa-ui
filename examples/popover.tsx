import { Popover } from "@/components/ui/popover/component";

export function Example() {
  return (
    <Popover label="Share options" trigger={<button type="button">Share</button>}>
      <p>Anyone with the link can view.</p>
      <button type="button" data-popover-close="">Done</button>
    </Popover>
  );
}
