import { useState } from "react";
import { LightboxFrame } from "@/components/ui/lightbox-frame/component";

export function Example() {
  const [open, setOpen] = useState(false);
  return (
    <LightboxFrame
      open={open}
      onOpenChange={setOpen}
      slides={[{ id: "a", title: "Specimen A", visual: <div /> }]}
    />
  );
}
