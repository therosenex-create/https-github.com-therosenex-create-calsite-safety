import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { Shell } from "@/components/shell";
import { legacyRouteHidden } from "@/lib/feature-flags";
import { routeAllowed } from "@/lib/route-policy";
import { totpStatus } from "@/lib/services/mfa";
import { getActor, getLocale } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [actor, locale, jar] = await Promise.all([getActor(), getLocale(), headers()]);
  const path = jar.get("x-pathname") ?? "/app";
  if (legacyRouteHidden(path)) notFound();
  if (!routeAllowed(actor.orgKind, path, actor.role)) redirect("/app");
  if (actor.role === "ADMIN" && path !== "/app/mfa") {
    const status = await totpStatus(actor);
    if (status.required && !status.enabled) redirect("/app/mfa");
  }
  return (
    <Shell actor={actor} locale={locale}>
      {children}
    </Shell>
  );
}
