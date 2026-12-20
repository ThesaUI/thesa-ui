import { useState } from "react";
import { ModalSheet } from "@/components/ui/modal-sheet/component";

export function Example() {
  const [open, setOpen] = useState(false);
  return (
    <ModalSheet open={open} onOpenChange={setOpen} title="Rotate API key">
      <p>Active tokens will expire immediately after rotation.</p>
    </ModalSheet>
  );
}
