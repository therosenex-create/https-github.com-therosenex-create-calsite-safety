"use client";

import { AppErrorPanel } from "@/components/app-error-panel";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main>
      <AppErrorPanel reset={reset} />
    </main>
  );
}
