import type { OrgKind } from "@prisma/client";

// Which side of the platform may open which /app page. Services enforce the
// same rules; this keeps people from landing on screens that do not apply.

const shared = ["/app", "/app/settings", "/app/billing", "/app/audit", "/app/guidance", "/app/mfa"];
const agencyOnly = ["/app/solicitations", "/app/contractors"];

function matches(path: string, prefix: string) {
  return prefix === "/app" ? path === "/app" : path === prefix || path.startsWith(`${prefix}/`);
}

export function routeAllowed(kind: OrgKind, path: string) {
  if (!path.startsWith("/app")) return true;
  if (shared.some((prefix) => matches(path, prefix))) return true;
  const isAgencyRoute = agencyOnly.some((prefix) => matches(path, prefix));
  return kind === "AGENCY" ? isAgencyRoute : !isAgencyRoute;
}
