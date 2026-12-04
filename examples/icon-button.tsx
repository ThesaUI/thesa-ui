"use client";

import { useState } from "react";
import { IconButton } from "@/components/ui/icon-button/component";

export function Example() {
  const [saved, setSaved] = useState(false);

  return (
    <IconButton icon="favourite" label="Favourite" pressed={saved} onPressedChange={setSaved} />
  );
}
