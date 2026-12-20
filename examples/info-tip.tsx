import { InfoTip } from "@/components/ui/info-tip/component";

export function Example() {
  return (
    <InfoTip content="Synchronize workspace ledger" shortcut="⌘S" side="top">
      <button type="button">Sync</button>
    </InfoTip>
  );
}
