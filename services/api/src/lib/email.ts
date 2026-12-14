import type { SalesContactRequest } from "@messages/shared-types";
import { env } from "../env.js";

async function sendEmail(params: { to: string; subject: string; text: string; replyTo?: string }): Promise<void> {
  if (!env.resendApiKey || !env.emailFrom) {
    // No provider configured (local dev): surface the message in the logs instead.
    console.log(`[email] to=${params.to} subject="${params.subject}"\n${params.text}`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${env.resendApiKey}`,
    },
    body: JSON.stringify({
      from: env.emailFrom,
      to: [params.to],
      subject: params.subject,
      text: params.text,
      reply_to: params.replyTo,
    }),
  });
  if (!res.ok) {
    throw new Error(`Email send failed: ${res.status} ${await res.text()}`);
  }
}

/** Organization invites are sent by our own backend, not Clerk. */
export async function sendOrgInviteEmail(params: {
  to: string;
  organizationName: string;
  inviteId: string;
}): Promise<void> {
  const link = `${env.webBaseUrl}/invites/accept?invite=${encodeURIComponent(params.inviteId)}`;
  await sendEmail({
    to: params.to,
    subject: `You've been invited to ${params.organizationName}`,
    text: `You've been invited to join ${params.organizationName}. Sign in or sign up, then accept the invite:\n\n${link}\n\nThis invite expires in 7 days.`,
  });
}

/** Tells the platform admins that an organization / individual account wants to be verified. */
export async function sendVerificationRequestEmail(params: {
  to: string;
  kind: "organization" | "account";
  name: string;
  note?: string;
  link: string;
}): Promise<void> {
  const what = params.kind === "organization" ? "organization" : "personal account";
  await sendEmail({
    to: params.to,
    subject: `Verification requested: ${params.name}`,
    text: `The ${what} "${params.name}" asked to be verified.${
      params.note ? `

Their note:
${params.note}` : ""
    }

Review it here:
${params.link}`,
  });
}

const DECISION_SUBJECT: Record<string, (name: string) => string> = {
  approve: (name) => `${name} was approved`,
  reject: (name) => `${name} was not approved`,
  suspend: (name) => `${name} was suspended`,
  reinstate: (name) => `${name} was reinstated and is pending review`,
};
const DECISION_BODY: Record<string, string> = {
  approve: "It is now verified and can send messages without the hourly limit.",
  reject: "It was not approved. You can fix what the reviewers mentioned and request verification again.",
  suspend: "It was suspended and cannot send messages until it is reinstated.",
  reinstate: "It is back to pending: it can send up to 20 messages per hour until it is approved.",
};

/** Tells an organization admin / account owner what the platform admins decided. */
export async function sendVerificationDecisionEmail(params: {
  to: string;
  name: string;
  action: "approve" | "reject" | "suspend" | "reinstate";
  note?: string;
  link: string;
}): Promise<void> {
  await sendEmail({
    to: params.to,
    subject: DECISION_SUBJECT[params.action]!(params.name),
    text: `${DECISION_BODY[params.action]}${
      params.note ? `

Note from the reviewers:
${params.note}` : ""
    }

${params.link}`,
  });
}

/** A company that asked for a paid plan. Answering the email writes to them. */
export async function sendSalesContactEmail({ to, ...contact }: SalesContactRequest & { to: string }): Promise<void> {
  const plan = contact.plan === "enterprise" ? "Enterprise" : "Premium";
  const lines = [
    `Plan: ${plan}`,
    `Empresa: ${contact.company}`,
    contact.website && `Sitio web: ${contact.website}`,
    `Contacto: ${contact.contactName}`,
    `Correo: ${contact.email}`,
    contact.phone && `Teléfono: ${contact.phone}`,
    contact.message && `\nQué necesita:\n${contact.message}`,
  ];
  await sendEmail({
    to,
    subject: `${contact.company} quiere el plan ${plan}`,
    text: lines.filter(Boolean).join("\n"),
    replyTo: contact.email,
  });
}

/** Tells a customer who has never signed in that an account has messaged them. */
export async function sendCustomerOutreachEmail(params: {
  to: string;
  senderName: string;
}): Promise<void> {
  await sendEmail({
    to: params.to,
    subject: `${params.senderName} sent you a message`,
    text: `${params.senderName} sent you a message. Open the app and sign in with this email address to read and reply.`,
  });
}
