import { PRIVACY_EMAIL, PRODUCT_NAME } from "./brand";
import { logServerEvent } from "./log";

export type InvitationMessage = {
  to: string;
  companyName: string;
  inviteeName: string;
};

export type PasswordResetMessage = {
  to: string;
  name: string;
  link: string;
  expiresMinutes: number;
};

export type DeletionNotice = {
  name: string;
  email: string;
  message: string | null;
};

export type NoticeMessage = {
  to: string;
  subject: string;
  text: string;
};

export type MailResult = {
  delivered: boolean;
  provider: string;
  reason: string;
};

export interface Mailer {
  sendInvitation(message: InvitationMessage): Promise<MailResult>;
  sendPasswordReset(message: PasswordResetMessage): Promise<MailResult>;
  sendDeletionNotice(message: DeletionNotice): Promise<MailResult>;
  sendNotice(message: NoticeMessage): Promise<MailResult>;
}

function providerName() {
  return process.env.EMAIL_PROVIDER?.trim().toLowerCase() || "unset";
}

class UnconfiguredMailer implements Mailer {
  private result(): MailResult {
    const provider = providerName();
    return {
      delivered: false,
      provider,
      reason: provider === "unset"
        ? "EMAIL_PROVIDER is not set. No message was sent."
        : `EMAIL_PROVIDER=${provider} is missing its settings in this build. No message was sent.`,
    };
  }
  async sendInvitation(): Promise<MailResult> {
    return this.result();
  }
  async sendPasswordReset(): Promise<MailResult> {
    return this.result();
  }
  async sendDeletionNotice(): Promise<MailResult> {
    return this.result();
  }
  async sendNotice(): Promise<MailResult> {
    return this.result();
  }
}

/** Sends through the Resend HTTP API. Requires RESEND_API_KEY and EMAIL_FROM. */
class ResendMailer implements Mailer {
  constructor(private apiKey: string, private from: string) {}

  private async send(to: string, subject: string, text: string): Promise<MailResult> {
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: this.from, to: [to], subject, text }),
      });
      if (!response.ok) {
        logServerEvent("mail_failed", { provider: "resend", status: response.status });
        return { delivered: false, provider: "resend", reason: `Provider returned ${response.status}.` };
      }
      return { delivered: true, provider: "resend", reason: "Accepted by provider." };
    } catch {
      logServerEvent("mail_failed", { provider: "resend", status: 0 });
      return { delivered: false, provider: "resend", reason: "Provider could not be reached." };
    }
  }

  sendInvitation(message: InvitationMessage) {
    return this.send(
      message.to,
      `You were added to ${message.companyName} on ${PRODUCT_NAME}`,
      `Hello ${message.inviteeName},\n\nAn admin at ${message.companyName} added you to ${PRODUCT_NAME}. Ask them for your temporary password, then sign in and change it under Settings.\n\n${PRODUCT_NAME}`,
    );
  }

  sendPasswordReset(message: PasswordResetMessage) {
    return this.send(
      message.to,
      `Reset your ${PRODUCT_NAME} password`,
      `Hello ${message.name},\n\nUse this link to set a new password. It works once and expires in ${message.expiresMinutes} minutes:\n\n${message.link}\n\nIf you did not ask for this, ignore this email. Your password has not changed.\n\n${PRODUCT_NAME}`,
    );
  }

  sendNotice(message: NoticeMessage) {
    return this.send(message.to, message.subject, message.text);
  }

  sendDeletionNotice(message: DeletionNotice) {
    const note = message.message?.trim() ? message.message.trim() : "(no message)";
    return this.send(
      PRIVACY_EMAIL,
      `${PRODUCT_NAME} deletion request`,
      `A person used the public form at /privacy#deletion.\n\nName: ${message.name}\nEmail: ${message.email}\n\n${note}\n\n${PRODUCT_NAME} does not say whether this email has an account.`,
    );
  }
}

export function getMailer(): Mailer {
  if (providerName() === "resend") {
    const apiKey = process.env.RESEND_API_KEY?.trim();
    const from = process.env.EMAIL_FROM?.trim();
    if (apiKey && from) return new ResendMailer(apiKey, from);
  }
  return new UnconfiguredMailer();
}
