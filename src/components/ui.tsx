import Link from "next/link";
import type { ReactNode } from "react";

export function EmptyState({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="empty-state">
      <p className="font-serif text-xl text-navy">{title}</p>
      {body ? <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-muted">{body}</p> : null}
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function KpiCard({
  href,
  label,
  value,
  hint,
  tone = "navy",
}: {
  href: string;
  label: string;
  value: string | number;
  hint?: string;
  tone?: "navy" | "teal" | "champagne";
}) {
  const valueClass = tone === "teal" ? "text-pine" : tone === "champagne" ? "text-champagne-deep" : "text-navy";
  return (
    <Link href={href} className="kpi">
      <p className="eyebrow">{label}</p>
      <p className={`mt-3 font-serif text-4xl ${valueClass}`}>{value}</p>
      {hint ? <p className="mt-2 text-sm leading-5 text-muted">{hint}</p> : null}
    </Link>
  );
}

export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-8">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <h2 className="panel-title">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function BarList({
  rows,
  empty,
}: {
  rows: { label: string; value: number; href?: string }[];
  empty: string;
}) {
  const max = Math.max(0, ...rows.map((row) => row.value));
  if (rows.length === 0 || max === 0) {
    return <EmptyState title={empty} />;
  }
  return (
    <ul className="card space-y-4">
      {rows.map((row) => {
        const width = Math.max(6, Math.round((row.value / max) * 100));
        const content = (
          <>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="font-semibold text-navy">{row.label}</span>
              <span className="tabular-nums text-muted">{row.value}</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-sand">
              <div className="h-full rounded-full bg-gradient-to-r from-navy to-pine" style={{ width: `${width}%` }} />
            </div>
          </>
        );
        return (
          <li key={row.label}>
            {row.href ? (
              <Link href={row.href} className="block">
                {content}
              </Link>
            ) : (
              content
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function QuickAction({ href, label, hint }: { href: string; label: string; hint?: string }) {
  return (
    <Link href={href} className="card flex min-h-20 flex-col justify-center transition hover:border-champagne/60">
      <p className="font-semibold text-navy">{label}</p>
      {hint ? <p className="mt-1 text-sm text-muted">{hint}</p> : null}
    </Link>
  );
}
