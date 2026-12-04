import { Dialog } from "@/components/ui/dialog/component";

export function Example() {
  return (
    <Dialog
      trigger="Delete project"
      title="Delete project?"
      description="This cannot be undone."
      confirmLabel="Delete"
      onConfirm={() => console.log("deleted")}
    />
  );
}
