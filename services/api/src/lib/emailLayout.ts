/**
 * Turns an email's content into a plain-text body and an HTML one with Mensaju's look.
 * Email clients ignore most CSS: the HTML uses tables and inline styles only, and the
 * text version stays complete for clients that don't show HTML.
 */

/** One piece of an email, in order. */
export type EmailBlock =
  | { type: "paragraph"; text: string }
  /** Something a person wrote (a note, a request): quoted, never trusted as HTML. */
  | { type: "quote"; label: string; text: string }
  /** The main thing to do: a button in HTML, the label and the link in text. */
  | { type: "button"; label: string; url: string }
  /** Label–value rows, such as a contact's details. */
  | { type: "fields"; rows: [label: string, value: string][] }
  /** Secondary information, smaller. */
  | { type: "small"; text: string };

export interface EmailContent {
  /** The big line at the top. */
  title: string;
  blocks: (EmailBlock | false | undefined | null | "")[];
  /** The line under every email. */
  footer: string;
  /** The recipient's language, for the HTML `lang`. */
  language: string;
}

const COLORS = {
  ink: "#12282a",
  petrol: "#0f3d3e",
  petrolLight: "#1d5a5a",
  mango: "#ffb627",
  mangoSoft: "#fff4d6",
  mist: "#edf3f1",
  line: "#d0dcd8",
  gray: "#4d6467",
};
/**
 * The official logo for light backgrounds (`brand/logo/mensaju-fondo-claro.png`), as a 320 px PNG
 * shown at 160 px: email clients don't show SVG, so it is served from the site.
 */
const LOGO_PATH = "/email/mensaju-logo.png";
const FONT ="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Escapes text and keeps its line breaks. */
const multiline = (text: string) => escapeHtml(text).replace(/\r?\n/g, "<br>");

/** Only http(s) links become buttons or anchors. */
const safeUrl = (url: string) => (/^https?:\/\//i.test(url) ? escapeHtml(url) : "#");

function blockText(block: EmailBlock): string {
  switch (block.type) {
    case "paragraph":
    case "small":
      return block.text;
    case "quote":
      return `${block.label}\n${block.text}`;
    case "button":
      return `${block.label}:\n${block.url}`;
    case "fields":
      return block.rows.map(([label, value]) => `${label}: ${value}`).join("\n");
  }
}

function blockHtml(block: EmailBlock): string {
  switch (block.type) {
    case "paragraph":
      return `<p style="margin:0 0 16px;font-size:16px;line-height:1.55;color:${COLORS.ink};">${multiline(block.text)}</p>`;
    case "small":
      return `<p style="margin:0 0 16px;font-size:14px;line-height:1.5;color:${COLORS.gray};">${multiline(block.text)}</p>`;
    case "quote":
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px;"><tr><td style="background:${COLORS.mangoSoft};border-left:4px solid ${COLORS.mango};border-radius:8px;padding:14px 16px;">
<p style="margin:0 0 6px;font-size:13px;font-weight:700;color:${COLORS.gray};text-transform:uppercase;letter-spacing:.04em;">${escapeHtml(block.label.replace(/:\s*$/, ""))}</p>
<p style="margin:0;font-size:15px;line-height:1.55;color:${COLORS.ink};">${multiline(block.text)}</p>
</td></tr></table>`;
    case "button": {
      const url = safeUrl(block.url);
      return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 12px;"><tr><td style="border-radius:999px;background:${COLORS.petrol};">
<a href="${url}" target="_blank" style="display:inline-block;padding:13px 28px;font-family:${FONT};font-size:16px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:999px;">${escapeHtml(block.label)}</a>
</td></tr></table>
<p style="margin:0 0 20px;font-size:13px;line-height:1.5;color:${COLORS.gray};word-break:break-all;"><a href="${url}" target="_blank" style="color:${COLORS.petrolLight};">${escapeHtml(block.url)}</a></p>`;
    }
    case "fields":
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px;border:1px solid ${COLORS.line};border-radius:8px;border-collapse:separate;">${block.rows
        .map(
          ([label, value], i) =>
            `<tr><td style="padding:10px 14px;font-size:14px;color:${COLORS.gray};white-space:nowrap;vertical-align:top;${i ? `border-top:1px solid ${COLORS.line};` : ""}">${escapeHtml(label)}</td><td style="padding:10px 14px;font-size:15px;color:${COLORS.ink};font-weight:600;word-break:break-word;${i ? `border-top:1px solid ${COLORS.line};` : ""}">${multiline(value)}</td></tr>`,
        )
        .join("")}</table>`;
  }
}

export function renderEmail(content: EmailContent, baseUrl: string): { text: string; html: string } {
  const blocks = content.blocks.filter((b): b is EmailBlock => Boolean(b));
  const text = blocks.map(blockText).join("\n\n");
  const preheader = blocks.find((b) => b.type === "paragraph")?.text ?? content.title;
  const home = safeUrl(baseUrl);

  const html = `<!DOCTYPE html>
<html lang="${escapeHtml(content.language)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(content.title)}</title>
</head>
<body style="margin:0;padding:0;background:${COLORS.mist};font-family:${FONT};-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${COLORS.mist};">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
<tr><td style="padding:0 4px 16px;">
<a href="${home}" target="_blank" style="text-decoration:none;"><img src="${safeUrl(`${baseUrl.replace(/\/$/, "")}${LOGO_PATH}`)}" width="160" height="39" alt="Mensaju" style="display:block;width:160px;height:39px;border:0;outline:none;font-family:${FONT};font-size:22px;font-weight:800;color:${COLORS.petrol};"></a>
</td></tr>
<tr><td style="background:#ffffff;border-radius:16px;border-top:6px solid ${COLORS.mango};padding:32px 32px 16px;font-family:${FONT};">
<h1 style="margin:0 0 20px;font-size:22px;line-height:1.3;font-weight:800;color:${COLORS.petrol};">${escapeHtml(content.title)}</h1>
${blocks.map(blockHtml).join("\n")}
</td></tr>
<tr><td style="padding:20px 4px 0;font-family:${FONT};font-size:12px;line-height:1.5;color:${COLORS.gray};">
${escapeHtml(content.footer)}<br>
<a href="${home}" target="_blank" style="color:${COLORS.gray};">${escapeHtml(baseUrl.replace(/^https?:\/\//, ""))}</a>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
  return { text, html };
}
