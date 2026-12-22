"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionState } from "@/components/action-form";
import { getStripe } from "@/lib/billing/stripe";
import { AppError, isAppError } from "@/lib/errors";
import { errorText } from "@/lib/i18n";
import { logServerEvent } from "@/lib/log";
import { assertLegacyFeaturesEnabled } from "@/lib/feature-flags";
import { getActor, getLocale } from "@/lib/session";
import { openBillingPortal, startCheckout } from "@/lib/services/billing";
import { requestMonitoring, respondToShare, revokeShare, setShareScopes, stopMonitoring } from "@/lib/services/monitoring";
import {
  addSolicitationAddendum,
  awardSolicitation,
  cancelSolicitation,
  closeSolicitation,
  createSolicitation,
  importToBidDesk,
  joinPlanHolders,
  publishSolicitation,
  submitBidResponse,
  withdrawBidResponse,
} from "@/lib/services/solicitations";
import { siteUrl } from "@/lib/site-url";

function values(formData: FormData, keys: string[]) {
  const data: Record<string, string> = {};
  for (const key of keys) {
    const value = formData.get(key);
    data[key] = typeof value === "string" ? value : "";
  }
  return data;
}

function field(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

/** Stripe's error type, code and message carry no secrets and say why a billing call failed. */
function stripeErrorFields(error: unknown): Record<string, string> {
  if (!error || typeof error !== "object" || !("type" in error) || typeof error.type !== "string" || !error.type.startsWith("Stripe")) return {};
  const fields: Record<string, string> = { stripeType: error.type };
  if ("code" in error && typeof error.code === "string") fields.stripeCode = error.code;
  if ("message" in error && typeof error.message === "string") fields.stripeMessage = error.message.slice(0, 300);
  return fields;
}

async function fail(error: unknown): Promise<ActionState> {
  const locale = await getLocale();
  if (isAppError(error)) return { error: errorText(locale, error.code, error.field) };
  logServerEvent("action_failed", { name: error instanceof Error ? error.name : "unknown", ...stripeErrorFields(error) });
  return { error: errorText(locale, "generic") };
}

async function run(paths: string[], work: () => Promise<unknown>): Promise<ActionState> {
  try {
    await work();
  } catch (error) {
    return fail(error);
  }
  for (const path of paths) revalidatePath(path);
  return {};
}

// --- Billing ---------------------------------------------------------------

async function billingBaseUrl() {
  const base = await siteUrl();
  if (!base) throw new AppError("billing_not_configured");
  return base;
}

export async function checkoutAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  let url = "";
  try {
    url = await startCheckout(
      await getActor(),
      { plan: field(formData, "plan"), interval: field(formData, "interval") },
      { gateway: getStripe(), baseUrl: await billingBaseUrl() },
    );
  } catch (error) {
    return fail(error);
  }
  redirect(url);
}

export async function billingPortalAction(): Promise<ActionState> {
  let url = "";
  try {
    url = await openBillingPortal(await getActor(), { gateway: getStripe(), baseUrl: await billingBaseUrl() });
  } catch (error) {
    return fail(error);
  }
  redirect(url);
}

// --- Agency: solicitations ------------------------------------------------

const SOLICITATION_FIELDS = [
  "solicitationNumber",
  "title",
  "category",
  "description",
  "city",
  "county",
  "dueAt",
  "prebidAt",
  "prebidMandatory",
  "prebidLocation",
  "engineerEstimate",
  "bidBondPercent",
  "licenseClassRequired",
  "dirRequired",
  "requireIipp",
  "maxEmr",
  "safetyRequirements",
  "contactName",
  "contactEmail",
];

export async function solicitationCreateAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  let id = "";
  try {
    assertLegacyFeaturesEnabled();
    id = (await createSolicitation(await getActor(), values(formData, SOLICITATION_FIELDS))).id;
  } catch (error) {
    return fail(error);
  }
  revalidatePath("/app/solicitations");
  redirect(`/app/solicitations/${id}`);
}

function solicitationPaths(formData: FormData) {
  const id = field(formData, "solicitationId");
  return ["/app/solicitations", `/app/solicitations/${id}`, "/app", "/bids"];
}

export async function solicitationPublishAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return run(solicitationPaths(formData), async () => {
    assertLegacyFeaturesEnabled();
    return publishSolicitation(await getActor(), field(formData, "solicitationId"));
  });
}

export async function solicitationCloseAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return run(solicitationPaths(formData), async () => {
    assertLegacyFeaturesEnabled();
    return closeSolicitation(await getActor(), field(formData, "solicitationId"));
  });
}

export async function solicitationCancelAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return run(solicitationPaths(formData), async () => {
    assertLegacyFeaturesEnabled();
    return cancelSolicitation(await getActor(), field(formData, "solicitationId"));
  });
}

export async function solicitationAddendumAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return run(solicitationPaths(formData), async () => {
    assertLegacyFeaturesEnabled();
    return addSolicitationAddendum(await getActor(), values(formData, ["solicitationId", "issuedOn", "summary"]));
  });
}

export async function solicitationAwardAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return run([...solicitationPaths(formData), "/app/contractors"], async () => {
    assertLegacyFeaturesEnabled();
    return awardSolicitation(await getActor(), field(formData, "solicitationId"), field(formData, "responseId"));
  });
}

export async function monitoringRequestAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return run([...solicitationPaths(formData), "/app/contractors"], async () =>
    requestMonitoring(await getActor(), values(formData, ["contractorOrgId", "solicitationId", "note"])),
  );
}

export async function monitoringStopAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return run(["/app/contractors"], async () => stopMonitoring(await getActor(), field(formData, "shareId")));
}

// --- Contractor: opportunities and sharing ---------------------------------

function opportunityPaths(formData: FormData) {
  const id = field(formData, "solicitationId");
  return ["/app/opportunities", `/app/opportunities/${id}`];
}

export async function opportunityJoinAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return run(opportunityPaths(formData), async () => {
    assertLegacyFeaturesEnabled();
    return joinPlanHolders(await getActor(), field(formData, "solicitationId"));
  });
}

export async function opportunitySubmitAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return run(opportunityPaths(formData), async () => {
    assertLegacyFeaturesEnabled();
    return submitBidResponse(await getActor(), values(formData, ["solicitationId", "bidTotal", "addendaAcknowledged", "note"]));
  });
}

export async function opportunityWithdrawAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return run(opportunityPaths(formData), async () => {
    assertLegacyFeaturesEnabled();
    return withdrawBidResponse(await getActor(), field(formData, "solicitationId"));
  });
}

export async function opportunityImportAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  let id = "";
  try {
    assertLegacyFeaturesEnabled();
    id = (await importToBidDesk(await getActor(), field(formData, "solicitationId"))).id;
  } catch (error) {
    return fail(error);
  }
  revalidatePath("/app/bids");
  redirect(`/app/bids/${id}`);
}

export async function shareRespondAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return run(["/app/sharing"], async () => respondToShare(await getActor(), field(formData, "shareId"), field(formData, "decision") === "accept"));
}

export async function shareRevokeAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return run(["/app/sharing"], async () => revokeShare(await getActor(), field(formData, "shareId")));
}

export async function shareScopesAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return run(["/app/sharing"], async () => setShareScopes(await getActor(), field(formData, "shareId"), formData.getAll("scope").map(String)));
}
