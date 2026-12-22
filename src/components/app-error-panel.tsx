"use client";

import Link from "next/link";

export function AppErrorPanel({ reset, compact = false }: { reset: () => void; compact?: boolean }) {
  return (
    <div className={compact ? "mx-auto max-w-lg py-8" : "mx-auto max-w-lg px-4 py-16"}>
      <h1 className="font-serif text-3xl text-navy">This page could not be shown</h1>
      <p className="mt-2 text-sm text-muted">
        If this page is not available for your role, go back to Today. Nothing was changed if a save failed.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link className="btn" href="/app">
          Back
        </Link>
        <button className="btn-secondary" type="button" onClick={() => reset()}>
          Try again
        </button>
      </div>
    </div>
  );
}
