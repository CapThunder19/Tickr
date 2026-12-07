import { Suspense } from "react";
import TraderView from "./TraderView";

export default function TraderPage() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-panel" />}>
      <TraderView />
    </Suspense>
  );
}
