import { IconButton } from "@/components/ui/icon-button/component";
import { GlyphMechanism } from "@/components/ui/icon-button-glyph-mechanism/component";

export function Example() {
  return (
    <IconButton icon="settings" label="Settings" defaultPressed={false} effect={<GlyphMechanism />} />
  );
}
