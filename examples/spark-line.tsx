import { SparkLine } from "@/components/ui/spark-line/component";

export function Example() {
  return (
    <SparkLine
      label="Throughput"
      unit=" req/s"
      tone="success"
      data={[420, 485, 460, 540, 610, 595, 680]}
      labels={["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]}
    />
  );
}
