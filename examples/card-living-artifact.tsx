import { Card, CardContent, CardHeader } from "@/components/ui/card/component";
import { LivingArtifact } from "@/components/ui/card-living-artifact/component";

export function Example() {
  return (
    <Card variant="interactive" effect={<LivingArtifact />}>
      <CardHeader>
        <h3>Field recorder</h3>
      </CardHeader>
      <CardContent>
        <p>Move across the surface, then press an empty part of the card.</p>
      </CardContent>
    </Card>
  );
}
