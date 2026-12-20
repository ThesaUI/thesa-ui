import { useState } from "react";
import { NoticeToast, type NoticeToastItem } from "@/components/ui/notice-toast/component";

export function Example() {
  const [toasts, setToasts] = useState<NoticeToastItem[]>([
    { id: "1", title: "Snapshot saved", description: "Revision #418 persisted.", variant: "success" }
  ]);
  return (
    <NoticeToast
      position="inline"
      items={toasts}
      onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
    />
  );
}
