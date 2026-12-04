import { Progress } from "@/components/ui/progress/component";

export function Example() {
  return (
    <>
      <Progress label="Uploading" value={40} />
      <Progress label="Syncing" shape="circular" value={null} />
    </>
  );
}
