import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card/component";

export function Example() {
  return (
    <Card variant="interactive">
      <CardHeader>
        <span data-card-stagger="">Updated 12 minutes ago</span>
        <h3>Storage usage</h3>
      </CardHeader>
      <CardContent>
        <p>68.4 GB of 100 GB used.</p>
      </CardContent>
      <CardFooter>
        <a href="/storage">Review files</a>
      </CardFooter>
    </Card>
  );
}
