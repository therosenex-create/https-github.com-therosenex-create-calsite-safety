"use client";

import { AppErrorPanel } from "@/components/app-error-panel";

export default function AppErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <AppErrorPanel reset={reset} compact />;
}
