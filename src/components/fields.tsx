import type { ReactNode } from "react";
import { t, type Locale } from "@/lib/i18n";

export function EnumOptions({ locale, group, values }: { locale: Locale; group: string; values: readonly string[] }) {
  return values.map((value) => (
    <option key={value} value={value}>
      {t(locale, `enum.${group}.${value}`)}
    </option>
  ));
}

export function TextField({
  label,
  name,
  type = "text",
  required,
  defaultValue,
  hint,
  autoComplete,
  id = `field-${name}`,
}: {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
  defaultValue?: string | null;
  hint?: string;
  autoComplete?: string;
  id?: string;
}) {
  return (
    <label className="block" htmlFor={id}>
      <span className="label">
        {label}
        {required ? " *" : ""}
      </span>
      <input
        id={id}
        className="input"
        name={name}
        type={type}
        required={required}
        defaultValue={defaultValue ?? ""}
        autoComplete={autoComplete}
      />
      {hint ? <span className="hint">{hint}</span> : null}
    </label>
  );
}

export function TextArea({
  label,
  name,
  required,
  defaultValue,
  hint,
  rows = 4,
}: {
  label: string;
  name: string;
  required?: boolean;
  defaultValue?: string | null;
  hint?: string;
  rows?: number;
}) {
  const id = `field-${name}`;
  return (
    <label className="block" htmlFor={id}>
      <span className="label">
        {label}
        {required ? " *" : ""}
      </span>
      <textarea id={id} className="input" name={name} required={required} rows={rows} defaultValue={defaultValue ?? ""} />
      {hint ? <span className="hint">{hint}</span> : null}
    </label>
  );
}

export function SelectField({
  label,
  name,
  defaultValue,
  hint,
  required,
  children,
}: {
  label: string;
  name: string;
  defaultValue?: string | null;
  hint?: string;
  required?: boolean;
  children: ReactNode;
}) {
  const id = `field-${name}`;
  return (
    <label className="block" htmlFor={id}>
      <span className="label">
        {label}
        {required ? " *" : ""}
      </span>
      <select id={id} className="input" name={name} defaultValue={defaultValue ?? undefined} required={required}>
        {children}
      </select>
      {hint ? <span className="hint">{hint}</span> : null}
    </label>
  );
}

export function PageHeader({ title, subtitle, eyebrow }: { title: string; subtitle?: string; eyebrow?: string }) {
  return (
    <div className="mb-6">
      {eyebrow ? <p className="eyebrow">{eyebrow}</p> : <p className="h-1 w-12 rounded-full bg-champagne" aria-hidden="true" />}
      <h1 className="mt-3 font-serif text-3xl text-navy md:text-4xl">{title}</h1>
      {subtitle ? <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">{subtitle}</p> : null}
    </div>
  );
}

export function Pager({
  page,
  total,
  pageSize,
  hrefFor,
  previous,
  next,
}: {
  page: number;
  total: number;
  pageSize: number;
  hrefFor: (page: number) => string;
  previous: string;
  next: string;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  return (
    <nav className="mt-4 flex items-center justify-between text-sm">
      <a className={page > 1 ? "btn-secondary" : "pointer-events-none opacity-40 btn-secondary"} href={hrefFor(Math.max(1, page - 1))}>
        {previous}
      </a>
      <span>
        {page} / {pages}
      </span>
      <a className={page < pages ? "btn-secondary" : "pointer-events-none opacity-40 btn-secondary"} href={hrefFor(page + 1)}>
        {next}
      </a>
    </nav>
  );
}

export function CheckBox({ name, label, defaultChecked }: { name: string; label: string; defaultChecked?: boolean }) {
  return (
    <label className="flex min-h-11 items-center gap-3 text-sm font-semibold">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="h-5 w-5" />
      {label}
    </label>
  );
}
