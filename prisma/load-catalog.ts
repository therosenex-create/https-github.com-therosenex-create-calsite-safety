import type { PrismaClient } from "@prisma/client";
import { agencies, jurisdictions, requirements, REVIEWED_ON, sources } from "./catalog";
import { sha256 } from "../src/lib/fingerprint";

export const CATALOG_TABLES = [
  "agencies",
  "jurisdictions",
  "regulatory_sources",
  "regulatory_versions",
  "regulatory_requirements",
  "requirement_triggers",
  "requirement_exceptions",
  "requirement_evidence_types",
  "requirement_applicability_rules",
] as const;

/** Idempotent catalog upsert. Touches catalog tables only. */
export async function loadRegulatoryCatalog(prisma: PrismaClient) {
  const agencyIds = new Map<string, string>();
  for (const agency of agencies) {
    const row = await prisma.agency.upsert({
      where: { code: agency.code },
      update: { name: agency.name, abbreviation: agency.abbreviation, websiteUrl: agency.websiteUrl, level: agency.level },
      create: agency,
    });
    agencyIds.set(agency.code, row.id);
  }

  const jurisdictionIds = new Map<string, string>();
  for (const jurisdiction of jurisdictions) {
    const row = await prisma.jurisdiction.upsert({
      where: { code: jurisdiction.code },
      update: {
        name: jurisdiction.name,
        kind: jurisdiction.kind,
        state: jurisdiction.state,
        packCode: jurisdiction.packCode,
        packStatus: jurisdiction.packStatus,
      },
      create: jurisdiction,
    });
    jurisdictionIds.set(jurisdiction.code, row.id);
  }

  const sourceIds = new Map<string, string>();
  for (const source of sources) {
    const data = {
      agencyId: agencyIds.get(source.agencyCode)!,
      jurisdictionId: jurisdictionIds.get(source.jurisdictionCode)!,
      title: source.title,
      documentKind: source.documentKind,
      subject: source.subject,
      officialUrl: source.officialUrl,
      versionLabel: "2026-11-02 catalog entry",
      geographicArea: source.jurisdictionCode === "US" ? "United States" : "California",
      reliability: source.reliability,
      reviewStatus: source.reviewStatus,
      isBinding: source.isBinding,
      limitations: source.limitations,
      retrievalStatus: source.retrievalStatus,
      retrievedAt: REVIEWED_ON,
      automatedRetrievalConfigured: false,
      contentFingerprint: null,
      fingerprintScope: source.retrievalStatus === "FETCHED_PARTIAL" ? "partial_review_notes" : "none",
    };
    const row = await prisma.regulatorySource.upsert({
      where: { code: source.code },
      update: data,
      create: { code: source.code, ...data },
    });
    sourceIds.set(source.code, row.id);
    await prisma.regulatoryVersion.deleteMany({ where: { sourceId: row.id } });
    await prisma.regulatoryVersion.create({
      data: {
        sourceId: row.id,
        versionLabel: "2026-11-02",
        retrievedAt: REVIEWED_ON,
        fingerprint: sha256(source.limitations),
        fingerprintScope: "catalog_note_not_official_document",
        notes:
          source.retrievalStatus === "BLOCKED"
            ? "Retrieval was blocked. No official text was stored."
            : "Fingerprint covers the catalog note only. It is not a fingerprint of the official document.",
      },
    });
  }

  for (const requirement of requirements) {
    const sourceId = sourceIds.get(requirement.sourceCode);
    if (!sourceId) throw new Error(`Missing source ${requirement.sourceCode}`);
    const source = sources.find((item) => item.code === requirement.sourceCode);
    const packCode = source?.jurisdictionCode === "CA" ? "CA" : null;
    const payload = {
      sourceId,
      packCode,
      title: requirement.title,
      citation: requirement.citation,
      plainLanguageEn: requirement.plainLanguageEn,
      plainLanguageEs: requirement.plainLanguageEs,
      officialExcerpt: requirement.officialExcerpt,
      excerptIsPartial: true,
      scope: requirement.scope,
      industry: requirement.industry,
      activity: requirement.activity,
      geographicScope: requirement.geographicScope,
      responsibleParty: requirement.responsibleParty,
      deadlineOrTrigger: requirement.deadlineOrTrigger,
      deadlineVerified: requirement.deadlineVerified,
      recurrence: requirement.recurrence,
      consequencesNote: null,
      reviewStatus: requirement.reviewStatus,
      limitations: requirement.limitations,
      lastVerifiedAt: requirement.reviewStatus === "UNREVIEWED" ? null : REVIEWED_ON,
      defaultApplicability: "POTENTIALLY_APPLICABLE" as const,
      legalAuthority: requirement.legalAuthority,
    };
    const saved = await prisma.regulatoryRequirement.upsert({
      where: { code: requirement.code },
      update: payload,
      create: { code: requirement.code, ...payload },
    });
    await prisma.requirementTrigger.deleteMany({ where: { requirementId: saved.id } });
    await prisma.requirementException.deleteMany({ where: { requirementId: saved.id } });
    await prisma.requirementEvidenceType.deleteMany({ where: { requirementId: saved.id } });
    await prisma.requirementApplicabilityRule.deleteMany({ where: { requirementId: saved.id } });
    if (requirement.triggers.length) {
      await prisma.requirementTrigger.createMany({
        data: requirement.triggers.map((trigger) => ({ requirementId: saved.id, ...trigger })),
      });
    }
    if (requirement.exceptions.length) {
      await prisma.requirementException.createMany({
        data: requirement.exceptions.map((exception) => ({ requirementId: saved.id, ...exception })),
      });
    }
    if (requirement.evidence.length) {
      await prisma.requirementEvidenceType.createMany({
        data: requirement.evidence.map((evidence) => ({ requirementId: saved.id, ...evidence })),
      });
    }
    if (requirement.rules.length) {
      await prisma.requirementApplicabilityRule.createMany({
        data: requirement.rules.map((rule) => ({ requirementId: saved.id, ...rule })),
      });
    }
  }

  return {
    agencies: agencies.length,
    jurisdictions: jurisdictions.length,
    sources: sources.length,
    requirements: requirements.length,
  };
}
