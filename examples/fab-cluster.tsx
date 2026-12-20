import { FabCluster } from "@/components/ui/fab-cluster/component";

export function Example() {
  return (
    <FabCluster
      direction="up"
      actions={[
        { id: "frame", label: "New Frame", icon: <span>+</span> },
        { id: "export", label: "Export Spec", icon: <span>E</span> }
      ]}
    />
  );
}
