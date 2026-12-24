import { z } from "zod";
import { AppError } from "./errors";
import { TAILGATE_TOPIC_CODES } from "./tailgate-topics";
import { parseDateOnly, pacificLocalToUtc } from "./time";
import { isIanaTimeZone, isKnownPackChoice } from "./regulatory-packs";

const text = (min: number, max: number) => z.string().trim().min(min, "too_small").max(max, "too_big");
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, "too_big")
    .optional()
    .or(z.literal(""))
    .transform((value) => (value ? value : null));

const dateOnly = z
  .string()
  .optional()
  .or(z.literal(""))
  .transform((value, ctx) => {
    if (!value) return null;
    try {
      return parseDateOnly(value);
    } catch {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "invalid" });
      return z.NEVER;
    }
  });

const requiredDateOnly = z.string().transform((value, ctx) => {
  try {
    const parsed = parseDateOnly(value);
    if (!parsed) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "too_small" });
      return z.NEVER;
    }
    return parsed;
  } catch {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "invalid" });
    return z.NEVER;
  }
});

const pacificDateTime = z.string().transform((value, ctx) => {
  try {
    return pacificLocalToUtc(value);
  } catch {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "invalid" });
    return z.NEVER;
  }
});

export const passwordSchema = z
  .string()
  .min(10, "password_rules")
  .max(200, "password_too_long")
  .refine((value) => Buffer.byteLength(value) <= 72, "password_too_long")
  .refine((value) => /[A-Za-z]/.test(value) && /[0-9]/.test(value), "password_rules");

export const AGENCY_TYPES = ["PUBLIC_AGENCY", "SCHOOL_OR_COLLEGE", "SPECIAL_DISTRICT"] as const;

export const registerSchema = z.object({
  companyName: text(2, 160),
  name: text(2, 120),
  email: z.string().trim().email("invalid").max(200).transform((value) => value.toLowerCase()),
  password: passwordSchema,
  confirmPassword: z.string(),
  accountType: z
    .enum(["CONTRACTOR", "AGENCY"])
    .optional()
    .or(z.literal(""))
    .transform((value) => (value === "AGENCY" ? "AGENCY" : "CONTRACTOR") as "CONTRACTOR" | "AGENCY"),
  agencyType: z
    .enum(AGENCY_TYPES)
    .optional()
    .or(z.literal(""))
    .transform((value) => (value ? value : null)),
}).refine((value) => value.password === value.confirmPassword, {
  message: "password_mismatch",
  path: ["confirmPassword"],
});

export const projectSchema = z
  .object({
    name: text(2, 160),
    code: z
      .string()
      .trim()
      .max(12, "too_big")
      .optional()
      .or(z.literal(""))
      .transform((value) => {
        const cleaned = (value ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
        return cleaned || null;
      }),
    jobsiteName: optionalText(160),
    streetAddress: text(3, 200),
    city: text(2, 80),
    county: text(2, 80),
    state: z.string().trim().length(2, "invalid").transform((value) => value.toUpperCase()),
    postalCode: optionalText(12),
    ownerType: z.enum(["PRIVATE", "PUBLIC_AGENCY", "SCHOOL_OR_COLLEGE", "SPECIAL_DISTRICT", "HOMEOWNER", "UNKNOWN"]),
    ownerName: optionalText(160),
    publicWorksStatus: z.enum([
      "UNKNOWN",
      "POTENTIALLY_APPLICABLE",
      "NOT_APPLICABLE",
      "APPLICABLE",
      "PENDING_QUALIFIED_REVIEW",
    ]),
    publicWorksRationale: z.string().trim().max(2000, "too_big").optional().or(z.literal("")).transform((value) => value ?? ""),
    description: optionalText(4000),
    scopeOfWork: optionalText(4000),
    status: z.enum(["PLANNED", "ACTIVE", "ON_HOLD", "COMPLETE"]),
    startDate: dateOnly,
    endDate: dateOnly,
    jurisdictionConfirmed: z.enum(["yes", "no"]).transform((value) => value === "yes"),
    timezone: z
      .string()
      .trim()
      .max(64, "too_big")
      .optional()
      .or(z.literal(""))
      .transform((value) => value || "America/Los_Angeles")
      .refine((value) => isIanaTimeZone(value), "invalid_timezone"),
    regulatoryPackCode: z
      .string()
      .trim()
      .max(8, "too_big")
      .optional()
      .or(z.literal(""))
      .transform((value) => (value ? value.toUpperCase() : null))
      .refine((value) => isKnownPackChoice(value), "invalid"),
  })
  .superRefine((value, ctx) => {
    if (value.publicWorksStatus !== "UNKNOWN" && value.publicWorksRationale.trim().length < 20) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["publicWorksRationale"], message: "rationale_required" });
    }
  });

export const employeeSchema = z.object({
  firstName: text(1, 80),
  lastName: text(1, 80),
  email: z
    .string()
    .trim()
    .max(200)
    .optional()
    .or(z.literal(""))
    .transform((value) => (value ? value.toLowerCase() : null))
    .refine((value) => value === null || z.string().email().safeParse(value).success, "invalid"),
  phone: optionalText(40),
  jobTitle: optionalText(80),
  trade: optionalText(80),
  preferredLanguage: z.enum(["en", "es"]),
  hireDate: dateOnly,
  status: z.enum(["ACTIVE", "INACTIVE"]),
  workerType: z.enum(["W2", "SUBCONTRACTOR", "SUB_1099"]).optional().default("W2"),
  companyName: optionalText(160),
});

export const meetingSchema = z.object({
  projectId: z.string().trim().min(1).optional().or(z.literal("")).transform((value) => value || null),
  title: text(2, 160),
  topic: text(2, 160),
  language: z.enum(["en", "es"]),
  scheduledAt: pacificDateTime,
  leaderName: text(2, 120),
  policyBasis: z.enum(["COMPANY_POLICY", "CONTRACT_REQUIREMENT", "RECORDED_AGAINST_CITATION"]),
  requirementCode: optionalText(80),
  discussionPoints: optionalText(4000),
  workerQuestions: optionalText(4000),
  followUp: optionalText(2000),
  notes: optionalText(4000),
  status: z.enum(["SCHEDULED", "COMPLETE"]),
});

export const trainingSchema = z.object({
  employeeId: z.string().trim().min(1, "too_small"),
  projectId: z.string().trim().optional().or(z.literal("")).transform((value) => value || null),
  topic: text(2, 160),
  provider: optionalText(160),
  completedOn: requiredDateOnly,
  expiresOn: dateOnly,
  evidenceNote: optionalText(2000),
});


const coordinate = (min: number, max: number) =>
  z
    .string()
    .trim()
    .optional()
    .transform((value, ctx) => {
      if (!value) return null;
      const parsed = Number(value);
      if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "invalid" });
        return z.NEVER;
      }
      return Math.round(parsed * 1e6) / 1e6;
    });

// Device location is optional. Latitude and longitude are saved together or not at all.
export const geoFields = {
  latitude: coordinate(-90, 90),
  longitude: coordinate(-180, 180),
  locationAccuracyM: z
    .string()
    .trim()
    .optional()
    .transform((value) => {
      if (!value) return null;
      const parsed = Math.round(Number(value));
      return Number.isFinite(parsed) && parsed >= 0 && parsed <= 100000 ? parsed : null;
    }),
};

export function geoPair<T extends { latitude: number | null; longitude: number | null; locationAccuracyM: number | null }>(value: T) {
  if ((value.latitude === null) !== (value.longitude === null)) return { latitude: null, longitude: null, locationAccuracyM: null };
  return {
    latitude: value.latitude,
    longitude: value.longitude,
    locationAccuracyM: value.latitude === null ? null : value.locationAccuracyM,
  };
}

export const inspectionSchema = z.object({
  projectId: z.string().trim().min(1, "too_small"),
  category: z.enum([
    "general",
    "walking_surfaces",
    "fall_protection",
    "ladders",
    "scaffolds",
    "excavation",
    "electrical",
    "ppe",
    "housekeeping",
    "heat",
    "emergency",
    "other",
  ]),
  inspectedAt: pacificDateTime,
  inspectorName: text(2, 120),
  location: optionalText(160),
  summary: text(2, 4000),
  status: z.enum(["OPEN", "CLOSED"]),
  ...geoFields,
});

export const findingSchema = z.object({
  description: text(2, 4000),
  severity: z.enum(["LOW", "MEDIUM", "HIGH", "IMMINENT_DANGER"]),
  immediateAction: optionalText(2000),
});

export const correctiveActionSchema = z.object({
  description: text(2, 4000),
  responsibleName: text(2, 120),
  dueDate: dateOnly,
  evidenceNote: optionalText(2000),
  status: z.enum(["OPEN", "COMPLETE"]),
});

export const incidentSchema = z.object({
  projectId: z.string().trim().optional().or(z.literal("")).transform((value) => value || null),
  type: z.enum(["INJURY", "ILLNESS", "NEAR_MISS", "PROPERTY_DAMAGE", "EXPOSURE", "OTHER"]),
  severity: z.enum(["LOW", "MEDIUM", "HIGH", "IMMINENT_DANGER"]),
  occurredAt: pacificDateTime,
  location: optionalText(160),
  description: text(2, 4000),
  immediateActions: optionalText(2000),
  peopleInvolved: optionalText(500),
  investigationNotes: optionalText(4000),
  status: z.enum(["OPEN", "UNDER_REVIEW", "CLOSED"]),
  ...geoFields,
});

export const documentSchema = z.object({
  projectId: z.string().trim().optional().or(z.literal("")).transform((value) => value || null),
  title: text(2, 160),
  category: z.enum(["iipp", "code_of_safe_practices", "sds", "training", "inspection", "permit", "incident", "other"]),
  description: optionalText(4000),
});

export const applicabilitySchema = z.object({
  requirementId: z.string().trim().min(1),
  projectId: z.string().trim().optional().or(z.literal("")).transform((value) => value || null),
  applicability: z.enum([
    "APPLICABLE",
    "POTENTIALLY_APPLICABLE",
    "NOT_APPLICABLE",
    "CONTRACTUALLY_REQUIRED",
    "RECOMMENDED_PRACTICE",
    "PENDING_QUALIFIED_REVIEW",
    "SUPERSEDED",
    "VERIFICATION_OVERDUE",
  ]),
  rationale: text(20, 2000),
  responsibleRole: optionalText(120),
});

export const evidenceLinkSchema = z.object({
  requirementId: z.string().trim().min(1),
  projectId: optionalText(80),
  recordKind: z.enum(["document", "inspection", "meeting", "training", "incident"]),
  recordId: z.string().trim().min(1, "too_small"),
  status: z.enum(["UPLOADED", "REVIEWED", "APPROVED", "COMPLETED"]),
  note: text(2, 2000),
});

export const orgSchema = z.object({
  name: text(2, 160),
  legalName: optionalText(160),
  dba: optionalText(160),
  mailingCity: optionalText(80),
  mailingState: optionalText(2),
  cslbLicenseNumber: optionalText(40),
  cslbClassification: optionalText(120),
  dirRegistrationNumber: optionalText(40),
  regulatoryPackCode: z
    .string()
    .trim()
    .max(8, "too_big")
    .optional()
    .or(z.literal(""))
    .transform((value) => (value ? value.toUpperCase() : null))
    .refine((value) => isKnownPackChoice(value), "invalid"),
});

export const licenseCheckSchema = z.object({
  kind: z.enum(["CSLB", "DIR_PWCR"]),
  status: z.enum([
    "VERIFICATION_REQUIRED",
    "LOOKUP_FAILED",
    "MANUALLY_RECORDED",
    "STALE",
    "EXPIRED",
    "SUSPENDED",
    "INACTIVE",
    "CANCELED",
  ]),
  note: text(20, 2000),
  documentId: z
    .string()
    .trim()
    .optional()
    .or(z.literal(""))
    .transform((value) => value || null),
});

export const reviewSchema = z.object({
  requirementId: z.string().trim().min(1, "too_small"),
  decision: z.enum(["STILL_PENDING", "SOURCE_READ_WITH_LIMITATIONS", "NEEDS_ANOTHER_PASS"]),
  note: text(40, 4000),
  acknowledgedNotCertification: z.string().refine((value) => value === "yes", "acknowledge_required"),
});

const optionalUrl = z
  .string()
  .trim()
  .max(500, "too_big")
  .optional()
  .or(z.literal(""))
  .transform((value) => value || null)
  .refine((value) => value === null || /^https?:\/\//i.test(value), "invalid");

export const permitSchema = z.object({
  projectId: z.string().trim().min(1, "too_small"),
  authorityName: text(2, 160),
  jurisdictionLabel: text(2, 160),
  permitType: text(2, 120),
  permitNumber: optionalText(80),
  status: z.enum(["NOT_STARTED", "DRAFT", "SUBMITTED", "CORRECTIONS", "USER_REPORTED_APPROVAL", "ISSUED", "CLOSED", "UNKNOWN"]),
  appliedOn: dateOnly,
  issuedOn: dateOnly,
  expiresOn: dateOnly,
  closedOn: dateOnly,
  notes: optionalText(4000),
  officialUrl: optionalUrl,
  documentId: z.string().trim().optional().or(z.literal("")).transform((value) => value || null),
  permitCategory: z
    .union([z.enum(["building", "demolition", "electrical", "mechanical", "plumbing", "grading", "excavation", "encroachment", "fire", "other", "custom"]), z.literal("")])
    .optional()
    .transform((value) => value || undefined),
});

export const heatPlanSchema = z.object({
  projectId: z.string().trim().optional().or(z.literal("")).transform((value) => value || null),
  waterProcedure: text(10, 4000),
  shadeProcedure: text(10, 4000),
  highHeatProcedure: text(10, 4000),
  emergencyProcedure: text(10, 4000),
  trainingNote: optionalText(2000),
});

export const smokePlanSchema = z.object({
  projectId: z.string().trim().optional().or(z.literal("")).transform((value) => value || null),
  manualCheckProcedure: text(20, 4000),
  controlNote: text(10, 4000),
  respiratorNote: optionalText(2000),
});

export const publicWorksSchema = z.object({
  projectId: z.string().trim().min(1, "too_small"),
  awardingBody: text(2, 160),
  registrationEvidenceNote: text(20, 4000),
  registrationDocumentId: z.string().trim().optional().or(z.literal("")).transform((value) => value || null),
  wageDeterminationId: optionalText(120),
  wageNote: text(10, 2000),
  apprenticeshipCraft: optionalText(120),
  apprenticeshipNote: optionalText(2000),
});

export const payrollDraftSchema = z.object({
  projectId: z.string().trim().min(1, "too_small"),
  weekEnding: requiredDateOnly,
  note: text(10, 2000),
});

export const citySourceSchema = z.object({
  cityName: text(2, 80),
  countyName: text(2, 80),
  subject: text(2, 160),
  officialUrl: optionalUrl,
  notes: text(20, 4000),
  agencyKind: z
    .union([z.enum(["CITY", "COUNTY", "FIRE", "WATER", "SCHOOL_DISTRICT", "CALTRANS_DISTRICT", "OTHER"]), z.literal("")])
    .optional()
    .transform((value) => value || undefined),
  contactName: optionalText(120),
  contactPhone: optionalText(40),
  contactEmail: optionalText(200),
  caltransDistrictNote: optionalText(500),
});

export const localRuleSchema = z.object({
  projectId: z.string().trim().optional().or(z.literal("")).transform((value) => value || null),
  requirementId: z.string().trim().optional().or(z.literal("")).transform((value) => value || null),
  topic: z.enum(["LOCAL_AMENDMENT", "FIRE_APPROVAL", "ENVIRONMENTAL", "RIGHT_OF_WAY", "OTHER"]),
  ruleText: text(10, 4000),
  citationUrl: optionalUrl,
  rationale: optionalText(2000),
  reviewStatus: z
    .union([z.enum(["UNREVIEWED", "PENDING_QUALIFIED_REVIEW", "SOURCE_LINKED", "NEEDS_UPDATE"]), z.literal("")])
    .optional()
    .transform((value) => value || undefined),
  documentId: z.string().trim().optional().or(z.literal("")).transform((value) => value || null),
});

export const closeoutSchema = z.object({
  projectId: z.string().trim().min(1, "too_small"),
  itemKey: z.enum([
    "REGISTRATION_NOTE",
    "DETERMINATION_ID",
    "PAYROLL_DRAFTS",
    "APPRENTICESHIP_NOTE",
    "FINAL_PAYROLL",
    "FINAL_DOCS",
    "SIGNOFF",
  ]),
  note: optionalText(4000),
  documentId: z.string().trim().optional().or(z.literal("")).transform((value) => value || null),
  signoffName: optionalText(120),
  acknowledgedNotASignature: z.string().optional().or(z.literal("")),
});

export const contractDocumentSchema = z.object({
  projectId: z.string().trim().min(1, "too_small"),
  documentId: z.string().trim().optional().or(z.literal("")).transform((value) => value || null),
  docType: z.enum(["RFP_RFQ", "PRIME", "SUBCONTRACT", "ADDENDUM", "SPECS", "OTHER"]),
  title: text(2, 160),
  parties: text(2, 200),
  effectiveOn: dateOnly,
  receivedOn: dateOnly,
  revisionLabel: optionalText(80),
  notes: optionalText(4000),
});

export const contractDraftSchema = z.object({
  contractDocumentId: z.string().trim().min(1, "too_small"),
  clauseReference: text(2, 200),
  quote: text(10, 4000),
  requirementId: z.string().trim().optional().or(z.literal("")).transform((value) => value || null),
});

export const contractAcceptSchema = z.object({
  draftId: z.string().trim().min(1, "too_small"),
  reason: text(20, 2000),
  dueOn: dateOnly,
});

export const contractTaskSchema = z.object({
  taskId: z.string().trim().min(1, "too_small"),
  status: z.enum(["OPEN", "DONE"]),
  documentId: z.string().trim().optional().or(z.literal("")).transform((value) => value || null),
});

export const contractImpactSchema = z.object({
  contractDocumentId: z.string().trim().min(1, "too_small"),
  note: text(20, 2000),
});

export const packetSchema = z.object({
  projectId: z.string().trim().optional().or(z.literal("")).transform((value) => value || null),
  title: text(2, 160),
  purposeNote: text(10, 2000),
});

export const packetItemSchema = z.object({
  packetId: z.string().trim().min(1, "too_small"),
  kind: z.enum(["MEETING", "INSPECTION", "INCIDENT", "PERMIT", "DOCUMENT", "PUBLIC_WORKS"]),
  recordId: z.string().trim().min(1, "too_small"),
});

export const catalogSearchSchema = z.object({
  q: z.string().trim().max(80).optional().or(z.literal("")),
  reviewStatus: z
    .union([z.enum(["UNREVIEWED", "PENDING_QUALIFIED_REVIEW", "SOURCE_LINKED", "NEEDS_UPDATE", "RETIRED"]), z.literal("")])
    .optional()
    .transform((value) => value || undefined),
  jurisdiction: z.string().trim().max(80).optional().or(z.literal("")).transform((value) => value || undefined),
  applicability: z
    .union([
      z.enum([
        "APPLICABLE",
        "POTENTIALLY_APPLICABLE",
        "NOT_APPLICABLE",
        "CONTRACTUALLY_REQUIRED",
        "RECOMMENDED_PRACTICE",
        "PENDING_QUALIFIED_REVIEW",
        "SUPERSEDED",
        "VERIFICATION_OVERDUE",
      ]),
      z.literal(""),
    ])
    .optional()
    .transform((value) => value || undefined),
});

const rosterNames = z.string().trim().max(4000, "too_big").transform((value, ctx) => {
  const names = value
    .split(/[,;\n]/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (names.length < 1) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "too_small" });
    return z.NEVER;
  }
  if (names.length > 60) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "too_big" });
    return z.NEVER;
  }
  if (names.some((name) => name.length < 2 || name.length > 120)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "invalid" });
    return z.NEVER;
  }
  return names;
});

export const tailgateSchema = z.object({
  projectId: z.string().trim().min(1, "too_small"),
  topicCode: z.enum(TAILGATE_TOPIC_CODES),
  conductedOn: requiredDateOnly,
  conductorName: text(2, 120),
  signatureName: text(2, 120),
  roster: rosterNames,
  language: z.enum(["en", "es"]),
});

export const iippHeaderSchema = z.object({
  title: z.string().trim().max(180, "too_big").default(""),
  revisionLabel: z.string().trim().max(40, "too_big").default(""),
  administratorName: optionalText(120),
  administratorTitle: optionalText(120),
  annualReviewOn: dateOnly,
});

export const iippSubmittalSchema = z.object({
  projectId: z.string().trim().min(1, "too_small"),
  companyName: text(2, 160),
  note: optionalText(1000),
});

export const inviteSchema = z.object({
  name: text(2, 120),
  email: z.string().trim().email("invalid").max(200).transform((value) => value.toLowerCase()),
  password: passwordSchema,
  role: z.enum(["ADMIN", "SAFETY_MANAGER", "WORKER", "ORG_REVIEWER"]),
});

const blankText = z.string().trim().max(80, "too_big").optional().or(z.literal(""));

export const deleteAccountSchema = z.object({
  currentPassword: z.string().min(1, "too_small").max(200, "password_too_long"),
  confirmDeletion: blankText,
  confirmWorkspace: blankText,
});

export const deletionRequestSchema = z.object({
  name: text(2, 120),
  email: z.string().trim().email("invalid").max(200).transform((value) => value.toLowerCase()),
  message: optionalText(2000),
  confirmRequest: blankText,
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("invalid").max(200).transform((value) => value.toLowerCase()),
});

export const passwordResetSchema = z
  .object({
    token: z.string().trim().min(20, "reset_invalid").max(200, "reset_invalid"),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: "password_mismatch",
    path: ["confirmPassword"],
  });

export const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(1, "too_small"),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: "password_mismatch",
    path: ["confirmPassword"],
  });

/** Largest amount a 32-bit integer cents column holds: $21,474,836.47. */
export const MAX_MONEY_CENTS = 2_147_483_647;

const money = z
  .string()
  .optional()
  .or(z.literal(""))
  .transform((value, ctx) => {
    const cleaned = (value ?? "").replace(/[$,\s]/g, "");
    if (!cleaned) return null;
    if (!/^\d{1,9}(\.\d{1,2})?$/.test(cleaned)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "invalid" });
      return z.NEVER;
    }
    const cents = Math.round(Number(cleaned) * 100);
    // Stored in 32-bit integer columns.
    if (cents > MAX_MONEY_CENTS) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "money_too_big" });
      return z.NEVER;
    }
    return cents;
  });

const optionalPercent = z
  .string()
  .optional()
  .or(z.literal(""))
  .transform((value, ctx) => {
    const cleaned = (value ?? "").replace(/[%\s]/g, "");
    if (!cleaned) return null;
    const parsed = Number(cleaned);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "invalid" });
      return z.NEVER;
    }
    return parsed;
  });

const checkbox = z
  .string()
  .optional()
  .transform((value) => value === "on" || value === "yes" || value === "true");

const optionalPacificDateTime = z
  .string()
  .optional()
  .or(z.literal(""))
  .transform((value, ctx) => {
    if (!value) return null;
    try {
      return pacificLocalToUtc(value);
    } catch {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "invalid" });
      return z.NEVER;
    }
  });

export const BID_STATUSES = ["TRACKING", "PREPARING", "SUBMITTED", "AWARDED", "NOT_AWARDED", "NO_BID"] as const;
export const BID_ITEM_KINDS = ["BASE", "ALLOWANCE", "ALTERNATE"] as const;

export const bidSchema = z.object({
  agencyName: text(2, 160),
  ownerType: z.enum(["PUBLIC_AGENCY", "SCHOOL_OR_COLLEGE", "SPECIAL_DISTRICT", "PRIVATE", "UNKNOWN"]),
  bidNumber: text(1, 80),
  title: text(3, 200),
  city: optionalText(80),
  county: optionalText(80),
  dueAt: pacificDateTime,
  prebidAt: optionalPacificDateTime,
  prebidMandatory: checkbox,
  portalUrl: z
    .string()
    .trim()
    .max(500, "too_big")
    .optional()
    .or(z.literal(""))
    .transform((value) => (value ? value : null))
    .refine((value) => value === null || /^https:\/\//i.test(value), "invalid"),
  engineerEstimate: money,
  bidBondPercent: optionalPercent,
  dirRequired: checkbox,
  licenseClassRequired: optionalText(80),
  notes: optionalText(4000),
});

export const bidSettingsSchema = z.object({
  bidId: z.string().trim().min(1, "too_small"),
  status: z.enum(BID_STATUSES),
  contingencyPercent: optionalPercent,
  contingencyInBid: checkbox,
  prebidAttended: checkbox,
});

export const bidAddendumSchema = z.object({
  bidId: z.string().trim().min(1, "too_small"),
  number: z.coerce.number().int("invalid").min(1, "too_small").max(999, "too_big"),
  issuedOn: requiredDateOnly,
  summary: text(3, 4000),
  affectsPricing: checkbox,
});

export const bidLineItemSchema = z.object({
  bidId: z.string().trim().min(1, "too_small"),
  itemNo: text(1, 20),
  description: text(2, 200),
  unit: z.string().trim().min(1, "too_small").max(12, "too_big").transform((value) => value.toUpperCase()),
  quantity: z
    .string()
    .transform((value, ctx) => {
      const parsed = Number(value.replace(/[,\s]/g, ""));
      if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 100_000_000) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "invalid" });
        return z.NEVER;
      }
      return parsed;
    }),
  unitPrice: money.refine((value) => value !== null, "too_small"),
  kind: z.enum(BID_ITEM_KINDS),
  priceGuideCode: optionalText(20),
  notes: optionalText(1000),
});

export const bidAssistSchema = z.object({
  bidId: z.string().trim().min(1, "too_small"),
  text: z.string().trim().max(120_000, "too_big").optional().or(z.literal("")).transform((value) => value ?? ""),
  saveText: checkbox,
});

export const prequalProfileSchema = z.object({
  emrRate: z
    .string()
    .optional()
    .or(z.literal(""))
    .transform((value, ctx) => {
      if (!value) return null;
      const parsed = Number(value);
      if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 5) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "invalid" });
        return z.NEVER;
      }
      return parsed;
    }),
  emrYear: z
    .string()
    .optional()
    .or(z.literal(""))
    .transform((value, ctx) => {
      if (!value) return null;
      const parsed = Number(value);
      if (!Number.isInteger(parsed) || parsed < 2000 || parsed > 2100) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "invalid" });
        return z.NEVER;
      }
      return parsed;
    }),
  bondingNote: optionalText(1000),
});

// Transforms make Zod's input type differ from its output. The third generic stays open on purpose.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function parseInput<T>(schema: z.ZodType<T, any>, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    const issue = result.error.issues[0];
    const field = String(issue?.path[0] ?? "form");
    const message = issue?.message ?? "invalid";
    const code = /^[a-z0-9_]+$/.test(message) ? message : "invalid";
    throw new AppError(code, field);
  }
  return result.data;
}

export type ProjectInput = z.infer<typeof projectSchema>;
export type EmployeeInput = z.infer<typeof employeeSchema>;
export type MeetingInput = z.infer<typeof meetingSchema>;
export type TrainingInput = z.infer<typeof trainingSchema>;
export type InspectionInput = z.infer<typeof inspectionSchema>;
export type FindingInput = z.infer<typeof findingSchema>;
export type CorrectiveInput = z.infer<typeof correctiveActionSchema>;
export type IncidentInput = z.infer<typeof incidentSchema>;
export type DocumentInput = z.infer<typeof documentSchema>;

// Platform: agency solicitations, contractor responses, compliance sharing.
const httpsEmail = z
  .string()
  .trim()
  .max(200, "too_big")
  .optional()
  .or(z.literal(""))
  .transform((value) => (value ? value.toLowerCase() : null))
  .refine((value) => value === null || z.string().email().safeParse(value).success, "invalid");

const optionalEmr = z
  .string()
  .optional()
  .or(z.literal(""))
  .transform((value, ctx) => {
    const cleaned = (value ?? "").trim();
    if (!cleaned) return null;
    const parsed = Number(cleaned);
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 5) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "invalid" });
      return z.NEVER;
    }
    return parsed;
  });

export const SOLICITATION_CATEGORIES = [
  "Paving and asphalt maintenance",
  "Slurry seal and crack seal",
  "Striping and signage",
  "Concrete and flatwork",
  "Grading and site work",
  "Underground utilities",
  "Building construction",
  "Roofing",
  "Electrical",
  "Mechanical and plumbing",
  "Landscape and irrigation",
  "Other",
] as const;

export const solicitationSchema = z.object({
  solicitationNumber: text(1, 80),
  title: text(3, 200),
  category: z.enum(SOLICITATION_CATEGORIES).optional().or(z.literal("")).transform((value) => (value ? value : null)),
  description: text(10, 20000),
  city: optionalText(80),
  county: optionalText(80),
  dueAt: pacificDateTime,
  prebidAt: optionalPacificDateTime,
  prebidMandatory: checkbox,
  prebidLocation: optionalText(240),
  engineerEstimate: money,
  bidBondPercent: optionalPercent,
  licenseClassRequired: optionalText(80),
  dirRequired: checkbox,
  requireIipp: checkbox,
  maxEmr: optionalEmr,
  safetyRequirements: optionalText(8000),
  contactName: optionalText(120),
  contactEmail: httpsEmail,
});

export const solicitationAddendumSchema = z.object({
  solicitationId: z.string().trim().min(1, "too_small"),
  issuedOn: requiredDateOnly,
  summary: text(3, 8000),
});

export const solicitationResponseSchema = z.object({
  solicitationId: z.string().trim().min(1, "too_small"),
  bidTotal: money.refine((value) => value !== null && value > 0, "too_small"),
  addendaAcknowledged: z.coerce.number().int("invalid").min(0, "invalid").max(999, "invalid"),
  note: optionalText(2000),
});

export const shareRequestSchema = z.object({
  contractorOrgId: z.string().trim().min(1, "too_small"),
  solicitationId: z.string().trim().optional().or(z.literal("")).transform((value) => (value ? value : null)),
  note: optionalText(1000),
});
