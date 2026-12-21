/**
 * Emails of the registration.
 *
 * @module
 */
import { renderMail, type MailContent } from "../../lib/mail/layout";
import type { MailLocale } from "../../lib/mail/locale";
import type { Mail } from "../../lib/mailer";

type MailTexts = Pick<MailContent, "subject" | "title" | "intro" | "notes"> & { button: string };

// In French, \u00a0 is the non-breaking space expected before a colon.
const VERIFICATION: Record<MailLocale, MailTexts> = {
  en: {
    subject: "Confirm your Jobist account",
    title: "Confirm your email address",
    intro: ["Someone (hopefully you) created a Jobist account with this email address. Confirm it to activate the account."],
    button: "Confirm my account",
    notes: ["If you did not sign up, ignore this email: no account will be created."],
  },
  fr: {
    subject: "Confirmez votre compte Jobist",
    title: "Confirmez votre adresse e-mail",
    intro: ["Quelqu’un (vous, en principe) a créé un compte Jobist avec cette adresse e-mail. Confirmez-la pour activer le compte."],
    button: "Confirmer mon compte",
    notes: ["Si vous ne vous êtes pas inscrit, ignorez cet e-mail\u00a0: aucun compte ne sera créé."],
  },
};

const ALREADY_REGISTERED: Record<MailLocale, MailTexts> = {
  en: {
    subject: "Sign-up attempt on your Jobist account",
    title: "You already have an account",
    intro: ["Someone tried to create a Jobist account with this email address, which already has one. If it was you, log in instead."],
    button: "Log in",
    notes: [
      "If you forgot your password, use your recovery key.",
      "If it was not you, you can ignore this email: your account was not changed.",
    ],
  },
  fr: {
    subject: "Tentative d’inscription sur votre compte Jobist",
    title: "Vous avez déjà un compte",
    intro: [
      "Quelqu’un a essayé de créer un compte Jobist avec cette adresse e-mail, qui en a déjà un. Si c’était vous, connectez-vous plutôt.",
    ],
    button: "Se connecter",
    notes: [
      "Si vous avez oublié votre mot de passe, utilisez votre clé de récupération.",
      "Si ce n’était pas vous, vous pouvez ignorer cet e-mail\u00a0: votre compte n’a pas été modifié.",
    ],
  },
};

const render = (to: string, publicUrl: string, locale: MailLocale, { button, ...texts }: MailTexts, url: string): Mail =>
  renderMail({ to, publicUrl, locale, ...texts, action: { label: button, url } });

/** Email with the link that activates a pending registration. The token is in the fragment: never sent to a server. */
export const verificationMail = (to: string, publicUrl: string, locale: MailLocale, token: string): Mail =>
  render(to, publicUrl, locale, VERIFICATION[locale], `${publicUrl}/verify#token=${token}`);

/** Email sent instead of a verification link when the address already has an account. */
export const alreadyRegisteredMail = (to: string, publicUrl: string, locale: MailLocale): Mail =>
  render(to, publicUrl, locale, ALREADY_REGISTERED[locale], `${publicUrl}/app`);
