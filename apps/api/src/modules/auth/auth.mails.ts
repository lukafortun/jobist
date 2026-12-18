/**
 * Emails of the registration.
 *
 * @module
 */
import { renderMail } from "../../lib/mail/layout";
import type { Mail } from "../../lib/mailer";

/** Email with the link that activates a pending registration. The token is in the fragment: never sent to a server. */
export const verificationMail = (to: string, publicUrl: string, token: string): Mail =>
  renderMail({
    to,
    subject: "Confirm your Jobist account",
    title: "Confirm your email address",
    intro: ["Someone (hopefully you) created a Jobist account with this email address. Confirm it to activate the account."],
    action: { label: "Confirm my account", url: `${publicUrl}/verify#token=${token}` },
    notes: ["If you did not sign up, ignore this email: no account will be created."],
    publicUrl,
  });

/** Email sent instead of a verification link when the address already has an account. */
export const alreadyRegisteredMail = (to: string, publicUrl: string): Mail =>
  renderMail({
    to,
    subject: "Sign-up attempt on your Jobist account",
    title: "You already have an account",
    intro: ["Someone tried to create a Jobist account with this email address, which already has one. If it was you, log in instead."],
    action: { label: "Log in", url: `${publicUrl}/app` },
    notes: [
      "If you forgot your password, use your recovery key.",
      "If it was not you, you can ignore this email: your account was not changed.",
    ],
    publicUrl,
  });
