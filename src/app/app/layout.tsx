import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { Shell } from "@/components/shell";
import { legacyRouteHidden } from "@/lib/feature-flags";
import { routeAllowed } from "@/lib/route-policy";
import { getActor, getLocale } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [actor, locale, jar] = await Promise.all([getActor(), getLocale(), headers()]);
  const path = jar.get("x-pathname") ?? "/app";
  if (legacyRouteHidden(path)) notFound();
  if (!routeAllowed(actor.orgKind, path)) redirect("/app");
  return (
    <Shell actor={actor} locale={locale}>
      {children}
    </Shell>
  );
}
