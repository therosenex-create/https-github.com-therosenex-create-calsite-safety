import { isLegacyNonSafetyPath } from "@/lib/feature-flags";

export type NavItem = readonly [string, string];

export const contractorPrimary = [
  ["/app", "nav.dashboard"],
  ["/app/projects", "nav.projects"],
  ["/app/tailgates", "nav.tailgates"],
  ["/app/iipp", "nav.iipp"],
] as const satisfies readonly NavItem[];

// Meetings stays routed at /app/meetings. It is not a second menu item;
// Tailgates is the one entry. Deeper merges are a later phase.
const contractorMore = [
  ["/app/opportunities", "nav.opportunities"],
  ["/app/bids", "nav.bids"],
  ["/app/inspections", "nav.inspections"],
  ["/app/meetings", "nav.meetings"],
  ["/app/employees", "nav.people"],
  ["/app/training", "nav.training"],
  ["/app/incidents", "nav.incidents"],
  ["/app/drafts", "nav.drafts"],
  ["/app/reminders", "nav.reminders"],
  ["/app/check-in", "nav.checkIn"],
  ["/app/documents", "nav.files"],
  ["/app/regulatory", "nav.requirements"],
  ["/app/regulatory/reviews", "nav.reviews"],
  ["/app/licensing", "nav.licensing"],
  ["/app/permits", "nav.permits"],
  ["/app/public-works", "nav.publicWorks"],
  ["/app/local-rules", "nav.localRules"],
  ["/app/packets", "nav.packets"],
  ["/app/contracts", "nav.contracts"],
  ["/app/heat", "nav.heat"],
  ["/app/smoke", "nav.smoke"],
  ["/app/jurisdictions", "nav.cities"],
  ["/app/guidance", "nav.guidance"],
  ["/app/sign", "nav.sign"],
  ["/app/sharing", "nav.sharing"],
  ["/app/billing", "nav.billing"],
  ["/app/settings", "nav.settings"],
  ["/install", "nav.install"],
] as const satisfies readonly NavItem[];

const agencyPrimary = [
  ["/app", "agency.dashboard"],
  ["/app/contractors", "nav.contractors"],
  ["/app/audit", "agency.audit"],
  ["/app/settings", "agency.settings"],
] as const satisfies readonly NavItem[];

const agencyLegacy = [["/app/solicitations", "nav.solicitations"]] as const satisfies readonly NavItem[];

const agencyMore = [
  ["/app/billing", "nav.billing"],
  ["/app/guidance", "nav.guidance"],
] as const satisfies readonly NavItem[];

const fieldPrimary = [
  ["/app", "nav.dashboard"],
  ["/app/check-in", "nav.checkIn"],
  ["/app/tailgates", "nav.tailgates"],
  ["/app/inspections", "nav.inspections"],
  ["/app/incidents", "nav.incidents"],
] as const satisfies readonly NavItem[];

const fieldMore = [
  ["/app/acknowledge", "nav.acknowledge"],
  ["/app/training", "nav.training"],
  ["/app/iipp", "nav.iipp"],
  ["/app/drafts", "nav.drafts"],
  ["/app/settings", "nav.settings"],
] as const satisfies readonly NavItem[];

const MEETINGS_HREF = "/app/meetings";

export function navFor(
  kind: "AGENCY" | "CONTRACTOR",
  legacyEnabled: boolean,
  role: "ADMIN" | "SAFETY_MANAGER" | "WORKER" | "ORG_REVIEWER" = "ADMIN",
): { primary: readonly NavItem[]; more: readonly NavItem[] } {
  if (kind === "AGENCY") {
    const primary = role === "ORG_REVIEWER" ? agencyPrimary.filter(([href]) => href !== "/app/audit") : agencyPrimary;
    const moreBase = legacyEnabled ? [...agencyLegacy, ...agencyMore] : agencyMore;
    const more = role === "ORG_REVIEWER" ? moreBase.filter(([href]) => href !== "/app/billing" && href !== "/app/solicitations") : moreBase;
    return { primary, more };
  }
  if (role === "WORKER") return { primary: fieldPrimary, more: fieldMore };
  const more = contractorMore.filter(([href]) => href !== MEETINGS_HREF && (legacyEnabled || !isLegacyNonSafetyPath(href)));
  return { primary: contractorPrimary, more };
}
