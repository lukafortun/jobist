/**
 * Emails of the registration, and of forgotten passwords.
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

const FORGOT_PASSWORD: Record<MailLocale, MailTexts> = {
  en: {
    subject: "Choose a new Jobist password",
    title: "Forgot your password?",
    intro: [
      "Someone (hopefully you) asked to change the password of your Jobist account.",
      "Have your recovery key ready: the 64 characters you were shown when you signed up. It is needed to choose a new password.",
    ],
    button: "Choose a new password",
    notes: [
      "Your data is encrypted: without your password or your recovery key, nobody can get it back, not even the administrator of this server.",
      "If it was not you, ignore this email: your password was not changed. Never give your recovery key to anyone.",
    ],
  },
  fr: {
    subject: "Choisissez un nouveau mot de passe Jobist",
    title: "Mot de passe oublié\u00a0?",
    intro: [
      "Quelqu’un (vous, en principe) a demandé à changer le mot de passe de votre compte Jobist.",
      "Préparez votre clé de récupération\u00a0: les 64 caractères affichés à votre inscription. Elle est nécessaire pour choisir un nouveau mot de passe.",
    ],
    button: "Choisir un nouveau mot de passe",
    notes: [
      "Vos données sont chiffrées\u00a0: sans votre mot de passe ni votre clé de récupération, personne ne peut les récupérer, pas même l’administrateur de ce serveur.",
      "Si ce n’était pas vous, ignorez cet e-mail\u00a0: votre mot de passe n’a pas changé. Ne donnez jamais votre clé de récupération à personne.",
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

/** Email that explains how to choose a new password. No token: the page it opens asks for the recovery key. */
export const forgotPasswordMail = (to: string, publicUrl: string, locale: MailLocale): Mail =>
  render(to, publicUrl, locale, FORGOT_PASSWORD[locale], `${publicUrl}/recover#email=${encodeURIComponent(to)}`);
