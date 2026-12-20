import { StepWizard } from "@/components/ui/step-wizard/component";

export function Example() {
  return (
    <StepWizard
      completeLabel="Launch"
      steps={[
        { id: "region", title: "Region", content: <p>Select primary edge region.</p> },
        { id: "review", title: "Review", content: <p>Confirm deployment policy.</p> }
      ]}
    />
  );
}
