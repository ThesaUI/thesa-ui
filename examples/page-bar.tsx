import { useState } from "react";
import { PageBar } from "@/components/ui/page-bar/component";

export function Example() {
  const [page, setPage] = useState(3);
  return <PageBar page={page} totalPages={12} onPageChange={setPage} />;
}
