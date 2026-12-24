import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "@/auth";
import { buildActor, type Actor } from "./actor";
import { prisma, bindTenant } from "./db";
import type { Locale } from "./i18n";
import { isSpanishPath } from "./locale-path";
import { sessionVersionMatches } from "./session-version";

export const getUrlLocale = cache(async (): Promise<Locale> => {
  const headerList = await headers();
  if (headerList.get("x-locale") === "es") return "es";
  const pathname = headerList.get("x-pathname") ?? "";
  return isSpanishPath(pathname) ? "es" : "en";
});

export const getLocale = cache(async (): Promise<Locale> => {
  const urlLocale = await getUrlLocale();
  if (urlLocale === "es") return "es";
  const jar = await cookies();
  return jar.get("locale")?.value === "es" ? "es" : "en";
});

export const getActor = cache(async (): Promise<Actor> => {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");
  const memberships = await prisma.membership.findMany({
    where: { userId: session.user.id },
    include: { organization: { include: { subscription: true } }, user: true },
    orderBy: { createdAt: "asc" },
  });
  const open = memberships.filter((item) => !item.organization.closedAt);
  if (open.length === 0) redirect("/sign-in?revoked=1");
  const jar = await cookies();
  const preferred = jar.get("calsite_org")?.value;
  const membership = open.find((item) => item.organizationId === preferred) ?? open[0];
  if (!sessionVersionMatches(session.user.sessionVersion, membership.user.sessionVersion)) redirect("/sign-in?revoked=1");
  const actor = buildActor({
    user: membership.user,
    role: membership.role,
    organization: membership.organization,
    subscription: membership.organization.subscription,
  });
  bindTenant(actor);
  return actor;
});

export async function getActorOrNull(): Promise<Actor | null> {
  const session = await auth();
  if (!session?.user?.id) return null;
  const memberships = await prisma.membership.findMany({
    where: { userId: session.user.id },
    include: { organization: { include: { subscription: true } }, user: true },
    orderBy: { createdAt: "asc" },
  });
  const open = memberships.filter((item) => !item.organization.closedAt);
  if (open.length === 0) return null;
  const jar = await cookies();
  const preferred = jar.get("calsite_org")?.value;
  const membership = open.find((item) => item.organizationId === preferred) ?? open[0];
  if (!sessionVersionMatches(session.user.sessionVersion, membership.user.sessionVersion)) return null;
  const actor = buildActor({
    user: membership.user,
    role: membership.role,
    organization: membership.organization,
    subscription: membership.organization.subscription,
  });
  bindTenant(actor);
  return actor;
}
