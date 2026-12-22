"use client";

import Link from "next/link";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const forbidden = error.message === "forbidden";
  return (
    <main className="mx-auto max-w-lg px-4 py-16">
      <h1 className="font-serif text-3xl text-navy">{forbidden ? "Not available for your role" : "Something went wrong"}</h1>
      <p className="mt-2 text-sm text-muted">
        {forbidden
          ? "This page is not available for the role you are signed in with. Nothing was changed."
          : "The page could not be shown. Nothing was changed if a save failed."}
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link className="btn" href="/app">
          Back
        </Link>
        <button className="btn-secondary" type="button" onClick={() => reset()}>
          Try again
        </button>
      </div>
    </main>
  );
}
