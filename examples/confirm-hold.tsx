import { ConfirmHold } from "@/components/ui/confirm-hold/component";

export function Example() {
  return (
    <ConfirmHold
      label="Hold to Purge Cache"
      holdingLabel="Purging..."
      confirmedLabel="Cache Purged"
      onConfirm={() => {}}
    />
  );
}
