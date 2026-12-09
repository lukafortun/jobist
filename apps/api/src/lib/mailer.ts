/**
 * Email sending.
 *
 * @module
 */
import nodemailer from "nodemailer";
import type { MailConfig } from "../config/env";

/** A plain-text email. */
export interface Mail {
  to: string;
  subject: string;
  text: string;
}

/** Sends emails. Injected, so tests can capture the messages instead of sending them. */
export interface Mailer {
  send(mail: Mail): Promise<void>;
  /** Connects and authenticates to the mail server, without sending anything. Throws if that fails. */
  verify(): Promise<void>;
}

/** Mailer that sends through the SMTP server of `config.smtpUrl`. */
export const createSmtpMailer = (config: MailConfig): Mailer => {
  const transport = nodemailer.createTransport(config.smtpUrl);
  return {
    async send({ to, subject, text }) {
      await transport.sendMail({ from: config.from, to, subject, text });
    },
    async verify() {
      await transport.verify();
    },
  };
};
