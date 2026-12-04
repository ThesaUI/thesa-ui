import { Switch } from "@/components/ui/switch/component";

export function Example() {
  return (
    <>
      <label htmlFor="sync">Sync automatically</label>
      <Switch id="sync" defaultChecked onCheckedChange={(checked) => console.log(checked)} />
    </>
  );
}
