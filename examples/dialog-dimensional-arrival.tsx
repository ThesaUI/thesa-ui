import { Dialog } from "@/components/ui/dialog/component";
import { DimensionalArrival } from "@/components/ui/dialog-dimensional-arrival/component";

export function Example() {
  return (
    <Dialog
      trigger="Delete project"
      title="Delete project?"
      description="This cannot be undone."
      confirmLabel="Delete"
      onConfirm={() => console.log("deleted")}
      effect={<DimensionalArrival />}
    />
  );
}
