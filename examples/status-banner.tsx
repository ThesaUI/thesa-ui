import { StatusBanner } from "@/components/ui/status-banner/component";

export function Example() {
  return (
    <StatusBanner
      variant="success"
      title="Deployment verified"
      description="All edge regions are serving build v2.4.0."
      code="OK-204"
      dismissible
    />
  );
}
