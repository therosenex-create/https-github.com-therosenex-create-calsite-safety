import { prisma } from "../db";
import { AppError } from "../errors";
import { sha256 } from "../fingerprint";
import { logServerEvent } from "../log";
import { getMailer, type DeletionNotice, type MailResult } from "../mailer";
import { deletionRequestSchema, parseInput } from "../validation";
import { consumeThrottle } from "./throttle";

export type DeletionRequestResult = { stored: boolean; mailed: boolean };

function isHoneypot(input: unknown) {
  if (!input || typeof input !== "object") return false;
  const website = (input as { website?: unknown }).website;
  return typeof website === "string" && website.trim().length > 0;
}

/**
 * Public deletion request. The form does not require a sign-in.
 * A filled honeypot is ignored so the page can show the same notice a real request gets.
 */
export async function submitDeletionRequest(
  input: unknown,
  deps: { ip: string; send?: (message: DeletionNotice) => Promise<MailResult> },
): Promise<DeletionRequestResult> {
  if (isHoneypot(input)) return { stored: false, mailed: false };
  const data = parseInput(deletionRequestSchema, input);
  if (data.confirmRequest !== "yes") throw new AppError("confirm_request");
  const created = await prisma.deletionRequest.create({
    data: {
      name: data.name,
      email: data.email,
      message: data.message,
      ipHash: sha256(deps.ip),
    },
  });
  const send = deps.send ?? ((message: DeletionNotice) => getMailer().sendDeletionNotice(message));
  let mailed = false;
  try {
    const mail = await send({ name: data.name, email: data.email, message: data.message });
    mailed = mail.delivered;
  } catch {
    logServerEvent("privacy_request_mail_failed", {});
    mailed = false;
  }
  if (mailed) {
    await prisma.deletionRequest.update({ where: { id: created.id }, data: { mailed: true } });
  }
  logServerEvent("privacy_request_saved", { mailed });
  return { stored: true, mailed };
}

export async function receiveDeletionRequest(input: unknown, ip: string) {
  await consumeThrottle("deletion_request", ip || "unknown");
  return submitDeletionRequest(input, { ip: ip || "unknown" });
}
