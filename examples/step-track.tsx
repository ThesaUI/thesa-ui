import { useState } from "react";
import { StepTrack } from "@/components/ui/step-track/component";

const steps = [
  { id: "spec", title: "Spec" },
  { id: "build", title: "Build" },
  { id: "verify", title: "Verify" },
  { id: "ship", title: "Ship" }
];

export function Example() {
  const [active, setActive] = useState(1);
  return <StepTrack steps={steps} activeStep={active} onStepSelect={setActive} />;
}
