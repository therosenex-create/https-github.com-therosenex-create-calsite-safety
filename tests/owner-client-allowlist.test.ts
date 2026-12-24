import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const SRC = path.join(process.cwd(), "src");

/** Owner-client query sites that exist on production main. A new site fails this test. */
const ALLOWLIST = [
  "src/app/api/health/route.ts prisma.$queryRaw",
  "src/lib/services/accounts.ts prisma.$transaction",
  "src/lib/services/accounts.ts prisma.licenseCheck.findMany",
  "src/lib/services/accounts.ts prisma.loginAttempt.count",
  "src/lib/services/accounts.ts prisma.loginAttempt.create",
  "src/lib/services/accounts.ts prisma.membership.count",
  "src/lib/services/accounts.ts prisma.membership.findFirst",
  "src/lib/services/accounts.ts prisma.membership.findMany",
  "src/lib/services/accounts.ts prisma.membership.update",
  "src/lib/services/accounts.ts prisma.organization.findUnique",
  "src/lib/services/accounts.ts prisma.organization.update",
  "src/lib/services/accounts.ts prisma.safetyDocument.findFirst",
  "src/lib/services/accounts.ts prisma.user.findUnique",
  "src/lib/services/accounts.ts prisma.user.update",
  "src/lib/services/accounts.ts tx.$queryRaw",
  "src/lib/services/accounts.ts tx.auditEvent.create",
  "src/lib/services/accounts.ts tx.employee.updateMany",
  "src/lib/services/accounts.ts tx.iippElement.createMany",
  "src/lib/services/accounts.ts tx.iippProgram.create",
  "src/lib/services/accounts.ts tx.licenseCheck.create",
  "src/lib/services/accounts.ts tx.loginAttempt.deleteMany",
  "src/lib/services/accounts.ts tx.membership.count",
  "src/lib/services/accounts.ts tx.membership.create",
  "src/lib/services/accounts.ts tx.membership.deleteMany",
  "src/lib/services/accounts.ts tx.membership.findFirst",
  "src/lib/services/accounts.ts tx.membership.findMany",
  "src/lib/services/accounts.ts tx.membership.findUnique",
  "src/lib/services/accounts.ts tx.organization.create",
  "src/lib/services/accounts.ts tx.organization.findUnique",
  "src/lib/services/accounts.ts tx.organization.update",
  "src/lib/services/accounts.ts tx.passwordResetToken.deleteMany",
  "src/lib/services/accounts.ts tx.subscription.create",
  "src/lib/services/accounts.ts tx.subscription.findUnique",
  "src/lib/services/accounts.ts tx.subscription.update",
  "src/lib/services/accounts.ts tx.user.create",
  "src/lib/services/accounts.ts tx.user.findUnique",
  "src/lib/services/accounts.ts tx.user.update",
  "src/lib/services/billing.ts prisma.billingEvent.create",
  "src/lib/services/billing.ts prisma.billingEvent.findMany",
  "src/lib/services/billing.ts prisma.billingEvent.findUnique",
  "src/lib/services/billing.ts prisma.billingEvent.update",
  "src/lib/services/billing.ts prisma.complianceShare.count",
  "src/lib/services/billing.ts prisma.employee.count",
  "src/lib/services/billing.ts prisma.project.count",
  "src/lib/services/billing.ts prisma.solicitation.count",
  "src/lib/services/billing.ts prisma.subscription.findUnique",
  "src/lib/services/billing.ts prisma.subscription.update",
  "src/lib/services/billing.ts prisma.subscription.updateMany",
  "src/lib/services/mfa.ts prisma.adminTotp.findUnique",
  "src/lib/services/mfa.ts prisma.adminTotp.update",
  "src/lib/services/mfa.ts prisma.membership.findFirst",
  "src/lib/services/monitoring.ts prisma.auditEvent.create",
  "src/lib/services/monitoring.ts prisma.auditEvent.findFirst",
  "src/lib/services/monitoring.ts prisma.complianceShare.create",
  "src/lib/services/monitoring.ts prisma.complianceShare.findFirst",
  "src/lib/services/monitoring.ts prisma.complianceShare.findMany",
  "src/lib/services/monitoring.ts prisma.complianceShare.findUnique",
  "src/lib/services/monitoring.ts prisma.complianceShare.update",
  "src/lib/services/monitoring.ts prisma.correctiveAction.count",
  "src/lib/services/monitoring.ts prisma.employee.count",
  "src/lib/services/monitoring.ts prisma.finding.groupBy",
  "src/lib/services/monitoring.ts prisma.iippProgram.findUnique",
  "src/lib/services/monitoring.ts prisma.iippRevision.findFirst",
  "src/lib/services/monitoring.ts prisma.incidentReport.count",
  "src/lib/services/monitoring.ts prisma.incidentReport.groupBy",
  "src/lib/services/monitoring.ts prisma.inspection.count",
  "src/lib/services/monitoring.ts prisma.organization.findFirst",
  "src/lib/services/monitoring.ts prisma.organization.findUniqueOrThrow",
  "src/lib/services/monitoring.ts prisma.project.count",
  "src/lib/services/monitoring.ts prisma.safetyMeeting.count",
  "src/lib/services/monitoring.ts prisma.shareGrant.create",
  "src/lib/services/monitoring.ts prisma.shareGrant.findMany",
  "src/lib/services/monitoring.ts prisma.shareGrant.updateMany",
  "src/lib/services/monitoring.ts prisma.solicitationResponse.findFirst",
  "src/lib/services/monitoring.ts prisma.trainingRecord.count",
  "src/lib/services/password-reset.ts prisma.$transaction",
  "src/lib/services/password-reset.ts prisma.passwordResetToken.count",
  "src/lib/services/password-reset.ts prisma.passwordResetToken.create",
  "src/lib/services/password-reset.ts prisma.passwordResetToken.findUnique",
  "src/lib/services/password-reset.ts prisma.user.findUnique",
  "src/lib/services/password-reset.ts prisma.user.findUniqueOrThrow",
  "src/lib/services/password-reset.ts tx.auditEvent.create",
  "src/lib/services/password-reset.ts tx.membership.findMany",
  "src/lib/services/password-reset.ts tx.passwordResetToken.create",
  "src/lib/services/password-reset.ts tx.passwordResetToken.updateMany",
  "src/lib/services/password-reset.ts tx.user.update",
  "src/lib/services/privacy.ts prisma.deletionRequest.create",
  "src/lib/services/privacy.ts prisma.deletionRequest.update",
  "src/lib/services/regulatory.ts unscoped.jurisdiction.findMany",
  "src/lib/services/regulatory.ts unscoped.regulatoryRequirement.findMany",
  "src/lib/services/regulatory.ts unscoped.regulatoryRequirement.findUnique",
  "src/lib/services/regulatory.ts unscoped.regulatorySource.findMany",
  "src/lib/services/regulatory.ts unscoped.regulatorySource.findUnique",
  "src/lib/services/solicitations.ts unscoped.solicitation.findMany",
  "src/lib/services/throttle.ts prisma.$transaction",
  "src/lib/services/throttle.ts prisma.kioskAttempt.deleteMany",
  "src/lib/services/throttle.ts prisma.loginAttempt.deleteMany",
  "src/lib/services/throttle.ts prisma.rateLimitEvent.count",
  "src/lib/services/throttle.ts prisma.rateLimitEvent.deleteMany",
  "src/lib/services/throttle.ts tx.$queryRaw",
  "src/lib/services/throttle.ts tx.rateLimitEvent.count",
  "src/lib/services/throttle.ts tx.rateLimitEvent.create",
  "src/lib/services/reminder-job.ts prisma.membership.findFirst",
  "src/lib/services/reminder-job.ts prisma.organization.findMany",
  "src/lib/session.ts prisma.membership.findMany",
] as const;

const OWNER_FILES = new Set([
  "src/app/api/health/route.ts",
  "src/lib/services/accounts.ts",
  "src/lib/services/billing.ts",
  "src/lib/services/mfa.ts",
  "src/lib/services/monitoring.ts",
  "src/lib/services/password-reset.ts",
  "src/lib/services/privacy.ts",
  "src/lib/services/reminder-job.ts",
  "src/lib/services/regulatory.ts",
  "src/lib/services/solicitations.ts",
  "src/lib/services/throttle.ts",
  "src/lib/session.ts",
]);

function filesIn(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? filesIn(full) : [full];
  });
}

function ownerClientFiles() {
  const found: string[] = [];
  for (const file of filesIn(SRC).filter((entry) => entry.endsWith(".ts") || entry.endsWith(".tsx"))) {
    const source = readFileSync(file, "utf8");
    const importsOwner =
      /import\s*\{[^}]*\bprisma\b[^}]*\}\s*from\s*["'][^"']*db["']/.test(source) && !/tenantPrisma as prisma/.test(source);
    const importsUnscoped = /prisma as unscoped/.test(source);
    if (importsOwner || importsUnscoped) found.push(path.relative(process.cwd(), file));
  }
  return found.sort();
}

function inventory() {
  const ops =
    "findMany|findFirst|findUnique|findFirstOrThrow|findUniqueOrThrow|create|createMany|update|updateMany|upsert|delete|deleteMany|count|groupBy|aggregate";
  const modelCall = new RegExp(`\\b(prisma|unscoped|tx)\\.([A-Za-z][A-Za-z0-9]*)\\.(${ops})\\b`, "g");
  const rawCall = /\b(prisma|unscoped|tx)\.\$(queryRaw|executeRaw|queryRawUnsafe|executeRawUnsafe|transaction)\b/g;
  const hits = new Set<string>();
  for (const file of ownerClientFiles()) {
    const source = readFileSync(path.join(process.cwd(), file), "utf8");
    const tenantAliased = /tenantPrisma as prisma/.test(source);
    for (const match of source.matchAll(modelCall)) {
      const client = match[1]!;
      if (tenantAliased && client === "prisma") continue;
      if (tenantAliased && client === "tx") continue;
      hits.add(`${file} ${client}.${match[2]}.${match[3]}`);
    }
    for (const match of source.matchAll(rawCall)) {
      const client = match[1]!;
      if (tenantAliased && client !== "unscoped") continue;
      hits.add(`${file} ${client}.$${match[2]}`);
    }
  }
  return [...hits].sort();
}

describe("owner-client company-data inventory", () => {
  it("fails when a new owner-client query appears outside the allowlist", () => {
    expect(ownerClientFiles()).toEqual([...OWNER_FILES].sort());
    const current = inventory();
    const allowed = new Set<string>(ALLOWLIST);
    const unexpected = current.filter((entry) => !allowed.has(entry));
    const missing = [...ALLOWLIST].filter((entry) => !current.includes(entry));
    expect(unexpected, "new owner-client queries").toEqual([]);
    expect(missing, "allowlist entries that disappeared").toEqual([]);
  });
});
