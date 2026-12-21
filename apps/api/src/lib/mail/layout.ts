/**
 * Look of the emails, in the colors of the site (apps/web/src/styles/theme.css).
 *
 * Mail clients support little HTML: tables for the layout, styles on each element (several clients drop <style>), no
 * remote font or image.
 *
 * @module
 */
import type { Mail } from "../mailer";
import type { MailLocale } from "./locale";

/** Identifies the logo among the parts of the email: the mailer attaches it under this name. */
export const LOGO_CID = "logo@jobist";

/** What an email says. Written once, rendered both as HTML and as plain text. */
export interface MailContent {
  to: string;
  /** Language of the texts below, and of the few the layout adds. */
  locale: MailLocale;
  subject: string;
  /** Heading of the message, shorter than the subject. */
  title: string;
  /** Paragraphs before the button. */
  intro: string[];
  action: { label: string; url: string };
  /** Smaller paragraphs after the button. */
  notes: string[];
  /** Address of the server that sends the email, shown at the bottom. */
  publicUrl: string;
}

/** What the layout itself says, around the content. */
const TEXTS: Record<MailLocale, { buttonHelp: string; sentBy: string; colon: string }> = {
  en: { buttonHelp: "Button not working? Copy this link into your browser:", sentBy: "Sent by", colon: ":" },
  fr: {
    buttonHelp: "Le bouton ne fonctionne pas\u00a0? Copiez ce lien dans votre navigateur\u00a0:",
    sentBy: "Envoyé par",
    colon: "\u00a0:",
  },
};

const CREAM = "#f4f0ea";
const BEIGE_TINT = "#e4ddd3";
const BROWN = "#54453e";
const ORANGE = "#dc7d45";
const INK = "#2f2520";
const FONT = "font-family:Inter,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (char) => ENTITIES[char] ?? char);

const paragraph = (text: string, style: string) => `<p style="margin:0 0 16px;${FONT};${style}">${escapeHtml(text)}</p>`;

const renderHtml = ({ locale, subject, title, intro, action, notes, publicUrl }: MailContent): string => {
  const url = escapeHtml(action.url);
  const site = escapeHtml(publicUrl);
  return `<!doctype html>
<html lang="${locale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:${CREAM}">
<div style="display:none;max-height:0;overflow:hidden">${escapeHtml(intro[0] ?? "")}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${CREAM}">
<tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px">
<tr><td style="padding:0 0 20px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td><img src="cid:${LOGO_CID}" width="40" height="40" alt="" style="display:block;border:0"></td>
<td style="padding-left:12px;${FONT};font-size:20px;font-weight:700;color:${INK}">Jobist</td>
</tr></table>
</td></tr>
<tr><td bgcolor="#ffffff" style="padding:32px 28px 16px;background-color:#ffffff;border:1px solid ${BEIGE_TINT};border-radius:16px">
<h1 style="margin:0 0 16px;${FONT};font-size:24px;line-height:1.25;font-weight:700;color:${INK}">${escapeHtml(title)}</h1>
${intro.map((text) => paragraph(text, `font-size:16px;line-height:1.55;color:${BROWN}`)).join("\n")}
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 24px"><tr>
<td bgcolor="${ORANGE}" style="border-radius:12px;background-color:${ORANGE}"><a href="${url}" style="display:inline-block;padding:14px 24px;${FONT};font-size:16px;font-weight:600;color:${INK};text-decoration:none">${escapeHtml(action.label)}</a></td>
</tr></table>
<p style="margin:0 0 24px;${FONT};font-size:13px;line-height:1.5;color:${BROWN}">${TEXTS[locale].buttonHelp}<br><a href="${url}" style="color:${BROWN};word-break:break-all">${url}</a></p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding-top:16px;border-top:1px solid ${BEIGE_TINT}">
${notes.map((text) => paragraph(text, `font-size:14px;line-height:1.5;color:${BROWN}`)).join("\n")}
</td></tr></table>
</td></tr>
<tr><td align="center" style="padding:20px 0 0;${FONT};font-size:13px;color:${BROWN}">${TEXTS[locale].sentBy} <a href="${site}" style="color:${BROWN}">${site.replace(/^https?:\/\//, "")}</a></td></tr>
</table>
</td></tr>
</table>
</body>
</html>
`;
};

const renderText = ({ locale, title, intro, action, notes, publicUrl }: MailContent): string =>
  [title, ...intro, `${action.label}${TEXTS[locale].colon}\n${action.url}`, ...notes, `-- \nJobist, ${publicUrl}`].join("\n\n");

/** The email to send: its content as HTML, and as plain text for the clients that prefer it. */
export const renderMail = (content: MailContent): Mail => ({
  to: content.to,
  subject: content.subject,
  text: renderText(content),
  html: renderHtml(content),
});
