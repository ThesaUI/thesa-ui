import { TreeView } from "@/components/ui/tree-view/component";

export function Example() {
  return (
    <TreeView
      defaultExpandedIds={["src"]}
      defaultSelectedId="tokens"
      nodes={[
        {
          id: "src",
          label: "src",
          children: [{ id: "tokens", label: "tokens.css", meta: "4 KB" }]
        }
      ]}
    />
  );
}
