/**
 * Email sending.
 *
 * @module
 */
import nodemailer from "nodemailer";
import type { MailConfig } from "../config/env";
import { LOGO_CID } from "./mail/layout";
import { LOGO_PNG } from "./mail/logo";

/** An email, as HTML and as plain text (see {@link "lib/mail/layout"!renderMail}). */
export interface Mail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/** Sends emails. Injected, so tests can capture the messages instead of sending them. */
export interface Mailer {
  send(mail: Mail): Promise<void>;
  /** Connects and authenticates to the mail server, without sending anything. Throws if that fails. */
  verify(): Promise<void>;
}

/**
 * Mailjet can replace the links of HTML emails with its own to count clicks, and add an image to count openings. Never
 * here: the links hold secret tokens, and the privacy policy promises no tracking. Other servers ignore these headers.
 */
const NO_TRACKING = { "X-Mailjet-TrackClick": "0", "X-Mailjet-TrackOpen": "0" };

/** Mailer that sends through the SMTP server of `config.smtpUrl`. */
export const createSmtpMailer = (config: MailConfig): Mailer => {
  const transport = nodemailer.createTransport(config.smtpUrl);
  return {
    async send(mail) {
      await transport.sendMail({
        ...mail,
        from: config.from,
        attachments: [{ cid: LOGO_CID, filename: "jobist.png", content: LOGO_PNG, contentDisposition: "inline" }],
        headers: NO_TRACKING,
      });
    },
    async verify() {
      await transport.verify();
    },
  };
};
