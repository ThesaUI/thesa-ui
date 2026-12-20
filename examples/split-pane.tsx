import { SplitPane } from "@/components/ui/split-pane/component";

export function Example() {
  return (
    <SplitPane
      defaultSplit={45}
      first={<div>Inspector</div>}
      second={<div>Canvas</div>}
    />
  );
}
