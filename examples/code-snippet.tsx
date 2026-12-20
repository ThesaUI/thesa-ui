import { CodeSnippet } from "@/components/ui/code-snippet/component";

export function Example() {
  return (
    <CodeSnippet
      filename="tokens.ts"
      language="ts"
      code={"export const radius = 14;\nexport const motionMs = 180;"}
    />
  );
}
