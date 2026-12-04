"use client";

import { useState } from "react";
import { Button, type ButtonState } from "@/components/ui/button/component";

export function Example() {
  const [state, setState] = useState<ButtonState>("idle");

  return (
    <Button
      state={state}
      onClick={() => {
        setState("loading");
        window.setTimeout(() => setState("success"), 1500);
      }}
    >
      {state === "loading" ? "Saving" : state === "success" ? "Saved" : "Save changes"}
    </Button>
  );
}
