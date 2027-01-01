import {
  DEFAULT_LANGUAGE,
  type Language,
  type ReportReason,
  type SalesContactRequest,
  type SocialImpactKind,
} from "@messages/shared-types";
import { env } from "../env.js";
import { type EmailBlock, renderEmail } from "./emailLayout.js";
import { logger } from "./logger.js";

async function sendEmail(params: {
  to: string;
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
}): Promise<void> {
  if (!env.resendApiKey || !env.emailFrom) {
    // No provider configured (local dev): surface the message in the logs instead.
    logger.info({ to: params.to, subject: params.subject, text: params.text }, "email (not sent: no provider)");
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
      html: params.html,
      reply_to: params.replyTo,
    }),
  });
  if (!res.ok) {
    throw new Error(`Email send failed: ${res.status} ${await res.text()}`);
  }
}

type Decision = "approve" | "reject" | "suspend" | "reinstate";
interface Email {
  subject: string;
  text: string;
}
/** Every email, in each language. Links and what people wrote are added after these texts. */
interface Texts {
  invite(organization: string): Email & { expires: string };
  /** The labels of the email's main button. */
  buttons: Record<"accept" | "review" | "panel" | "read", string>;
  /** The line under every email. */
  footer: string;
  verificationRequest(kind: "organization" | "account", name: string): Email;
  requestNote: string;
  decision: Record<Decision, (name: string) => Email>;
  decisionNote: string;
  outreach(sender: string): Email;
  outreachSms(sender: string): string;
  sales: Record<
    "subject" | "company" | "website" | "contact" | "email" | "phone" | "needs",
    string
  > &
    Record<"socialSubject" | "social" | "kind" | "registration" | "impact", string> & {
      kinds: Record<SocialImpactKind, string>;
    };
  report(account: string, reason: ReportReason): Email;
  /** `wanted` is the name or link asked for; `terms` the brands or words it matched. */
  nameRequest(current: string, wanted: string, terms: string): Email;
  nameDecision: Record<"approve" | "reject", (wanted: string) => Email>;
}

const TEXTS: Record<Language, Texts> = {
  es: {
    invite: (organization) => ({
      subject: `Te invitaron a ${organization}`,
      text: `Te invitaron a unirte a ${organization}. Entra o crea un usuario con este correo y acepta la invitación.`,
      expires: "La invitación vence en 7 días.",
    }),
    buttons: {
      accept: "Aceptar la invitación",
      review: "Revisar en el panel",
      panel: "Abrir el panel",
      read: "Leer el mensaje",
    },
    footer: "Correo automático de Mensaju.",
    verificationRequest: (kind, name) => ({
      subject: `Piden verificación: ${name}`,
      text: `${kind === "organization" ? "La organización" : "La cuenta personal"} «${name}» pidió que la verifiques.`,
    }),
    requestNote: "Su nota:",
    decision: {
      approve: (name) => ({
        subject: `${name} quedó verificada`,
        text: "Ya tiene el sello y puede enviar mensajes sin el límite por hora.",
      }),
      reject: (name) => ({
        subject: `No aprobamos la verificación de ${name}`,
        text: "Corrige lo que dice la nota y pide la verificación otra vez.",
      }),
      suspend: (name) => ({
        subject: `Suspendimos a ${name}`,
        text: "No puede enviar mensajes hasta que la reactivemos.",
      }),
      reinstate: (name) => ({
        subject: `Reactivamos a ${name}, falta verificarla`,
        text: "Vuelve a estar sin verificar: puede enviar hasta 20 mensajes por hora hasta que la aprobemos.",
      }),
    },
    decisionNote: "Nota de quien la revisó:",
    outreach: (sender) => ({
      subject: `${sender} te envió un mensaje`,
      text: `${sender} te envió un mensaje. Entra con este correo para leerlo y responder.`,
    }),
    outreachSms: (sender) => `${sender} te envió un mensaje. Entra con este número para leerlo y responder:`,
    report: (account, reason) => ({
      subject: `Reportaron la cuenta ${account}`,
      text: `Una persona reportó la cuenta «${account}» por ${{ spam: "spam", scam: "fraude", offensive: "contenido ofensivo", other: "otro motivo" }[reason]}.`,
    }),
    nameRequest: (current, wanted, terms) => ({
      subject: `Nombre por aprobar: ${wanted}`,
      text: `«${current}» quiere llamarse «${wanted}», que coincide con: ${terms}. Mientras lo revisas sigue con el nombre que tenía.`,
    }),
    nameDecision: {
      approve: (wanted) => ({
        subject: `Aprobamos el nombre ${wanted}`,
        text: "Ya lo ven así tus clientes.",
      }),
      reject: (wanted) => ({
        subject: `No aprobamos el nombre ${wanted}`,
        text: "Sigue con el nombre que tenía. Si tienes derecho a usar esa marca, escríbenos o pídelo otra vez con más datos.",
      }),
    },
    sales: {
      subject: "quiere el plan",
      company: "Empresa",
      website: "Sitio web",
      contact: "Contacto",
      email: "Correo",
      phone: "Teléfono",
      needs: "Qué necesita:",
      socialSubject: "(impacto social)",
      social: "Pide un plan sin costo o con descuento por impacto social",
      kind: "Tipo",
      kinds: {
        ngo: "ONG",
        foundation: "Fundación",
        cooperative: "Cooperativa",
        socialEnterprise: "Empresa social o B",
        education: "Institución educativa",
        other: "Otra",
      },
      registration: "Registro o NIT",
      impact: "Su impacto:",
    },
  },
  en: {
    invite: (organization) => ({
      subject: `You've been invited to ${organization}`,
      text: `You've been invited to join ${organization}. Sign in or sign up with this email address, then accept the invitation.`,
      expires: "The invitation expires in 7 days.",
    }),
    buttons: {
      accept: "Accept the invitation",
      review: "Review it in the panel",
      panel: "Open the panel",
      read: "Read the message",
    },
    footer: "Automatic email from Mensaju.",
    verificationRequest: (kind, name) => ({
      subject: `Verification requested: ${name}`,
      text: `The ${kind === "organization" ? "organization" : "personal account"} "${name}" asked to be verified.`,
    }),
    requestNote: "Their note:",
    decision: {
      approve: (name) => ({
        subject: `${name} is now verified`,
        text: "It has the seal and can send messages without the hourly limit.",
      }),
      reject: (name) => ({
        subject: `${name} was not approved`,
        text: "Fix what the note says and request verification again.",
      }),
      suspend: (name) => ({
        subject: `${name} was suspended`,
        text: "It can't send messages until we reinstate it.",
      }),
      reinstate: (name) => ({
        subject: `${name} was reinstated and still needs verification`,
        text: "It is unverified again: it can send up to 20 messages per hour until we approve it.",
      }),
    },
    decisionNote: "Note from the reviewer:",
    outreach: (sender) => ({
      subject: `${sender} sent you a message`,
      text: `${sender} sent you a message. Sign in with this email address to read it and reply.`,
    }),
    outreachSms: (sender) => `${sender} sent you a message. Sign in with this number to read it and reply:`,
    report: (account, reason) => ({
      subject: `The account ${account} was reported`,
      text: `Someone reported the account “${account}” for ${{ spam: "spam", scam: "fraud", offensive: "offensive content", other: "another reason" }[reason]}.`,
    }),
    nameRequest: (current, wanted, terms) => ({
      subject: `Name to approve: ${wanted}`,
      text: `"${current}" wants to be called "${wanted}", which matches: ${terms}. It keeps its current name while you review it.`,
    }),
    nameDecision: {
      approve: (wanted) => ({
        subject: `We approved the name ${wanted}`,
        text: "Your customers now see it.",
      }),
      reject: (wanted) => ({
        subject: `We didn't approve the name ${wanted}`,
        text: "It keeps its current name. If you have the right to use that brand, write to us or ask again with more details.",
      }),
    },
    sales: {
      subject: "wants the plan",
      company: "Company",
      website: "Website",
      contact: "Contact",
      email: "Email",
      phone: "Phone",
      needs: "What they need:",
      socialSubject: "(social impact)",
      social: "Asks for a free or discounted plan for social impact",
      kind: "Kind",
      kinds: {
        ngo: "NGO",
        foundation: "Foundation",
        cooperative: "Cooperative",
        socialEnterprise: "Social enterprise or B Corp",
        education: "Educational institution",
        other: "Other",
      },
      registration: "Registration or tax ID",
      impact: "Their impact:",
    },
  },
  pt: {
    invite: (organization) => ({
      subject: `Você recebeu um convite para ${organization}`,
      text: `Você recebeu um convite para participar de ${organization}. Entre ou crie um usuário com este e-mail e aceite o convite.`,
      expires: "O convite vence em 7 dias.",
    }),
    buttons: {
      accept: "Aceitar o convite",
      review: "Analisar no painel",
      panel: "Abrir o painel",
      read: "Ler a mensagem",
    },
    footer: "E-mail automático do Mensaju.",
    verificationRequest: (kind, name) => ({
      subject: `Pedido de verificação: ${name}`,
      text: `${kind === "organization" ? "A organização" : "A conta pessoal"} "${name}" pediu para ser verificada.`,
    }),
    requestNote: "Nota enviada:",
    decision: {
      approve: (name) => ({
        subject: `${name} foi verificada`,
        text: "Ela já tem o selo e pode enviar mensagens sem o limite por hora.",
      }),
      reject: (name) => ({
        subject: `A verificação de ${name} não foi aprovada`,
        text: "Corrija o que diz a nota e peça a verificação novamente.",
      }),
      suspend: (name) => ({
        subject: `${name} foi suspensa`,
        text: "Ela não pode enviar mensagens até ser reativada.",
      }),
      reinstate: (name) => ({
        subject: `${name} foi reativada, falta verificá-la`,
        text: "Ela voltou a ficar sem verificação: pode enviar até 20 mensagens por hora até ser aprovada.",
      }),
    },
    decisionNote: "Nota de quem analisou:",
    outreach: (sender) => ({
      subject: `${sender} enviou uma mensagem para você`,
      text: `${sender} enviou uma mensagem para você. Entre com este e-mail para ler e responder.`,
    }),
    outreachSms: (sender) => `${sender} enviou uma mensagem para você. Entre com este número para ler e responder:`,
    report: (account, reason) => ({
      subject: `A conta ${account} foi denunciada`,
      text: `Uma pessoa denunciou a conta “${account}” por ${{ spam: "spam", scam: "fraude", offensive: "conteúdo ofensivo", other: "outro motivo" }[reason]}.`,
    }),
    nameRequest: (current, wanted, terms) => ({
      subject: `Nome para aprovar: ${wanted}`,
      text: `"${current}" quer se chamar "${wanted}", que coincide com: ${terms}. Enquanto você analisa, continua com o nome que tinha.`,
    }),
    nameDecision: {
      approve: (wanted) => ({
        subject: `Aprovamos o nome ${wanted}`,
        text: "Seus clientes já o veem assim.",
      }),
      reject: (wanted) => ({
        subject: `Não aprovamos o nome ${wanted}`,
        text: "Continua com o nome que tinha. Se você tem direito de usar essa marca, escreva para nós ou peça de novo com mais detalhes.",
      }),
    },
    sales: {
      subject: "quer o plano",
      company: "Empresa",
      website: "Site",
      contact: "Contato",
      email: "E-mail",
      phone: "Telefone",
      needs: "Do que precisa:",
      socialSubject: "(impacto social)",
      social: "Pede um plano gratuito ou com desconto por impacto social",
      kind: "Tipo",
      kinds: {
        ngo: "ONG",
        foundation: "Fundação",
        cooperative: "Cooperativa",
        socialEnterprise: "Empresa social ou B",
        education: "Instituição de ensino",
        other: "Outra",
      },
      registration: "Registro ou CNPJ",
      impact: "Seu impacto:",
    },
  },
};

/** Who gets an email, in their language. Without one they get it in Spanish. */
export interface Recipient {
  to: string;
  language?: Language;
}
const textsFor = ({ language = DEFAULT_LANGUAGE }: Pick<Recipient, "language">) => TEXTS[language];
const customerLink = () => `${env.webBaseUrl}/c`;

/** Sends one email in the recipient's language: the plain text and the same content laid out in HTML. */
async function send(
  recipient: Recipient,
  subject: string,
  blocks: (EmailBlock | false | undefined | null | "")[],
  replyTo?: string,
): Promise<void> {
  const { language = DEFAULT_LANGUAGE } = recipient;
  const { text, html } = renderEmail(
    { title: subject, blocks, footer: TEXTS[language].footer, language },
    env.webBaseUrl,
  );
  await sendEmail({ to: recipient.to, subject, text, html, replyTo });
}

/** Organization invites are sent by our own backend, not Clerk. */
export async function sendOrgInviteEmail(
  params: Recipient & { organizationName: string; inviteId: string },
): Promise<void> {
  const texts = textsFor(params);
  const link = `${env.webBaseUrl}/invites/accept?invite=${encodeURIComponent(params.inviteId)}`;
  const { subject, text, expires } = texts.invite(params.organizationName);
  await send(params, subject, [
    { type: "paragraph", text },
    { type: "button", label: texts.buttons.accept, url: link },
    { type: "small", text: expires },
  ]);
}

/** Tells the platform admins that an organization / individual account wants to be verified. */
export async function sendVerificationRequestEmail(
  params: Recipient & { kind: "organization" | "account"; name: string; note?: string; link: string },
): Promise<void> {
  const texts = textsFor(params);
  const { subject, text } = texts.verificationRequest(params.kind, params.name);
  await send(params, subject, [
    { type: "paragraph", text },
    params.note && { type: "quote", label: texts.requestNote, text: params.note },
    { type: "button", label: texts.buttons.review, url: params.link },
  ]);
}

/** Tells an organization admin / account owner what the platform admins decided. */
export async function sendVerificationDecisionEmail(
  params: Recipient & { name: string; action: Decision; note?: string; link: string },
): Promise<void> {
  const texts = textsFor(params);
  const { subject, text } = texts.decision[params.action](params.name);
  await send(params, subject, [
    { type: "paragraph", text },
    params.note && { type: "quote", label: texts.decisionNote, text: params.note },
    { type: "button", label: texts.buttons.panel, url: params.link },
  ]);
}

/** A company that asked for a paid plan. Answering the email writes to them. */
export async function sendSalesContactEmail({
  to,
  language,
  ...contact
}: SalesContactRequest & Recipient): Promise<void> {
  const { sales } = textsFor({ language });
  const plan = contact.plan === "enterprise" ? "Enterprise" : "Premium";
  const rows = (pairs: [string, string | undefined][]) =>
    pairs.filter((pair): pair is [string, string] => Boolean(pair[1]));
  const social = contact.socialImpact;
  await send(
    { to, language },
    [contact.company, sales.subject, plan, social && sales.socialSubject].filter(Boolean).join(" "),
    [
      {
        type: "fields",
        rows: rows([
          ["Plan", plan],
          [sales.company, contact.company],
          [sales.website, contact.website],
          [sales.contact, contact.contactName],
          [sales.email, contact.email],
          [sales.phone, contact.phone],
        ]),
      },
      contact.message && { type: "quote", label: sales.needs, text: contact.message },
      social && { type: "paragraph", text: sales.social },
      social && {
        type: "fields",
        rows: rows([
          [sales.kind, sales.kinds[social.kind]],
          [sales.registration, social.registration],
        ]),
      },
      social && { type: "quote", label: sales.impact, text: social.description },
    ],
    contact.email,
  );
}

/** Tells a customer who has never signed in that an account has messaged them. */
export async function sendCustomerOutreachEmail(params: Recipient & { senderName: string }): Promise<void> {
  const texts = textsFor(params);
  const { subject, text } = texts.outreach(params.senderName);
  await send(params, subject, [
    { type: "paragraph", text },
    { type: "button", label: texts.buttons.read, url: customerLink() },
  ]);
}

/** The same, as a text message. */
export const customerOutreachSms = (senderName: string, language?: Language): string =>
  `${textsFor({ language }).outreachSms(senderName)} ${customerLink()}`;

/** Tells a platform admin that a customer reported an account. */
export async function sendReportEmail(
  params: Recipient & { accountName: string; reason: ReportReason; note?: string; link: string },
): Promise<void> {
  const texts = textsFor(params);
  const { subject, text } = texts.report(params.accountName, params.reason);
  await send(params, subject, [
    { type: "paragraph", text },
    params.note && { type: "quote", label: texts.requestNote, text: params.note },
    { type: "button", label: texts.buttons.review, url: params.link },
  ]);
}

/** Tells a platform admin that a name or link matched a brand or an insult and waits for them. */
export async function sendNameReviewRequestEmail(
  params: Recipient & { currentName: string; name?: string; linkName?: string; terms: string[]; link: string },
): Promise<void> {
  const texts = textsFor(params);
  const wanted = params.name ?? `/m/${params.linkName}`;
  const { subject, text } = texts.nameRequest(params.currentName, wanted, params.terms.join(", "));
  await send(params, subject, [
    { type: "paragraph", text },
    params.name && params.linkName && { type: "small", text: `/m/${params.linkName}` },
    { type: "button", label: texts.buttons.review, url: params.link },
  ]);
}

/** Tells an organization's admins / an account's owner what was decided about the name they asked for. */
export async function sendNameReviewDecisionEmail(
  params: Recipient & { name: string; action: "approve" | "reject"; note?: string; link: string },
): Promise<void> {
  const texts = textsFor(params);
  const { subject, text } = texts.nameDecision[params.action](params.name);
  await send(params, subject, [
    { type: "paragraph", text },
    params.note && { type: "quote", label: texts.decisionNote, text: params.note },
    { type: "button", label: texts.buttons.panel, url: params.link },
  ]);
}
