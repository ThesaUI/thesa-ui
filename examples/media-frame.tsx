import { MediaFrame } from "@/components/ui/media-frame/component";

export function Example() {
  return (
    <MediaFrame ratio="16:9" caption="Optical Bench 04" meta="RAW · 16:9">
      <img src="/specimen.jpg" alt="Optical bench specimen" />
    </MediaFrame>
  );
}
