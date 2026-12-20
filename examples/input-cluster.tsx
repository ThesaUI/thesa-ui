import { InputCluster } from "@/components/ui/input-cluster/component";

export function Example() {
  return (
    <InputCluster
      label="Custom domain"
      prefix="https://"
      suffix=".thesa.app"
      actionLabel="Verify"
      placeholder="north-edge"
    />
  );
}
