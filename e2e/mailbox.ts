/** Reads the emails the stack sends: none leaves this computer, Mailpit catches them all. */
import { expect } from '@playwright/test';

const MAILPIT = 'http://localhost:18025/api/v1';

const getJson = async (path: string): Promise<unknown> => (await fetch(`${MAILPIT}${path}`)).json();

/** Waits for the email sent to an address with this subject, and returns the link of its button. */
export const linkInMail = async (to: string, subject: string): Promise<string> => {
  let id: string | undefined;
  await expect
    .poll(
      async () => {
        const query = encodeURIComponent(`to:"${to}" subject:"${subject}"`);
        const { messages } = (await getJson(`/search?query=${query}`)) as { messages: { ID: string }[] };
        id = messages[0]?.ID;
        return id;
      },
      { message: `email "${subject}" to ${to}` },
    )
    .toBeDefined();
  const { Text: text } = (await getJson(`/message/${String(id)}`)) as { Text: string };
  const link = /http:\/\/localhost:18080\/\S+/.exec(text)?.[0];
  if (link === undefined) throw new Error(`No link in the email:\n${text}`);
  return link;
};
