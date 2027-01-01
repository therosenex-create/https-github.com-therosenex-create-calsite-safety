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
  ["/app/meetings", "nav.meetings"],
  ["/app/employees", "nav.workforce"],
  ["/app/check-in", "nav.attendance"],
  ["/app/field-reports", "nav.fieldReports"],
  ["/app/safety", "nav.safetyCenter"],
  ["/app/inspections", "nav.inspections"],
  ["/app/training", "nav.training"],
  ["/app/incidents", "nav.incidents"],
  ["/app/documents", "nav.documents"],
  ["/app/reports", "nav.reports"],
  ["/app/packets", "nav.packets"],
  ["/app/drafts", "nav.drafts"],
  ["/app/reminders", "nav.reminders"],
  ["/app/regulatory", "nav.requirements"],
  ["/app/regulatory/reviews", "nav.reviews"],
  ["/app/heat", "nav.heat"],
  ["/app/smoke", "nav.smoke"],
  ["/app/guidance", "nav.guidance"],
  ["/app/sign", "nav.sign"],
  ["/app/sharing", "nav.sharing"],
  ["/app/opportunities", "nav.opportunities"],
  ["/app/bids", "nav.bids"],
  ["/app/licensing", "nav.licensing"],
  ["/app/permits", "nav.permits"],
  ["/app/public-works", "nav.publicWorks"],
  ["/app/local-rules", "nav.localRules"],
  ["/app/contracts", "nav.contracts"],
  ["/app/jurisdictions", "nav.cities"],
  ["/app/billing", "nav.billing"],
  ["/app/settings", "nav.admin"],
  ["/app/audit", "nav.audit"],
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
  ["/app/tailgates", "nav.tailgates"],
  ["/app/inspections", "nav.inspections"],
  ["/app/incidents", "nav.incidents"],
] as const satisfies readonly NavItem[];

const fieldMore = [
  ["/app/check-in", "nav.checkIn"],
  ["/app/acknowledge", "nav.acknowledge"],
  ["/app/training", "nav.training"],
  ["/app/iipp", "nav.iipp"],
  ["/app/drafts", "nav.drafts"],
  ["/app/settings", "nav.settings"],
] as const satisfies readonly NavItem[];

const MEETINGS_HREF = "/app/meetings";

export type NavGroup = { labelKey: string; items: readonly NavItem[] };

export function navGroupsFor(
  kind: "AGENCY" | "CONTRACTOR",
  legacyEnabled: boolean,
  role: "ADMIN" | "SAFETY_MANAGER" | "WORKER" | "ORG_REVIEWER" = "ADMIN",
): NavGroup[] {
  const { primary, more } = navFor(kind, legacyEnabled, role);
  if (kind === "AGENCY") {
    return [
      { labelKey: "nav.group.executive", items: primary },
      { labelKey: "nav.group.admin", items: more },
    ];
  }
  if (role === "WORKER") {
    return [
      { labelKey: "nav.group.field", items: primary },
      { labelKey: "nav.group.records", items: more },
    ];
  }
  const byHref = new Map([...primary, ...more].map((item) => [item[0], item]));
  const pick = (hrefs: string[]) => hrefs.map((href) => byHref.get(href)).filter((item): item is NavItem => Boolean(item));
  return [
    { labelKey: "nav.group.executive", items: pick(["/app"]) },
    {
      labelKey: "nav.group.operations",
      items: pick(["/app/employees", "/app/check-in", "/app/field-reports", "/app/projects"]),
    },
    {
      labelKey: "nav.group.safety",
      items: pick(["/app/safety", "/app/iipp", "/app/tailgates", "/app/inspections", "/app/training", "/app/incidents", "/app/heat", "/app/smoke"]),
    },
    {
      labelKey: "nav.group.records",
      items: pick(["/app/documents", "/app/reports", "/app/packets", "/app/drafts", "/app/reminders", "/app/regulatory", "/app/regulatory/reviews", "/app/guidance", "/app/sign", "/app/sharing"]),
    },
    {
      labelKey: "nav.group.admin",
      items: pick(["/app/settings", "/app/audit", "/app/billing", "/install", "/app/opportunities", "/app/bids", "/app/licensing", "/app/permits", "/app/public-works", "/app/local-rules", "/app/contracts", "/app/jurisdictions"]),
    },
  ].filter((group) => group.items.length > 0);
}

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
  const more = contractorMore.filter(([href]) => {
    if (href === MEETINGS_HREF) return false;
    if (href === "/app/audit" && role !== "ADMIN") return false;
    if (href === "/app/billing" && role !== "ADMIN") return false;
    return legacyEnabled || !isLegacyNonSafetyPath(href);
  });
  return { primary: contractorPrimary, more };
}
