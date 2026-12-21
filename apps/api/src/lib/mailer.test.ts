import { createServer, type AddressInfo } from "node:net";
import { describe, expect, it } from "vitest";
import { renderMail } from "./mail/layout";
import { createSmtpMailer } from "./mailer";

/** Minimal SMTP server: accepts one email, and gives it as it was received. */
const receive = async (send: (smtpUrl: string) => Promise<void>): Promise<string> => {
  let received = "";
  const server = createServer((socket) => {
    let inData = false;
    socket.write("220 test\r\n");
    socket.on("data", (chunk) => {
      const text = chunk.toString();
      if (inData) {
        received += text;
        if (!received.endsWith("\r\n.\r\n")) return;
        inData = false;
        socket.write("250 ok\r\n");
      } else if (text.startsWith("DATA")) {
        inData = true;
        socket.write("354 go\r\n");
      } else {
        socket.write(text.startsWith("QUIT") ? "221 bye\r\n" : "250 ok\r\n");
      }
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    await send(`smtp://127.0.0.1:${String((server.address() as AddressInfo).port)}`);
  } finally {
    server.close();
  }
  return received;
};

describe("createSmtpMailer", () => {
  it("sends both versions with the logo inside, and refuses Mailjet's tracking", async () => {
    const mail = renderMail({
      to: "ada@example.com",
      locale: "en",
      subject: "Hello",
      title: "Title",
      intro: [],
      action: { label: "Open", url: "https://jobist.example" },
      notes: [],
      publicUrl: "https://jobist.example",
    });
    const raw = await receive((smtpUrl) =>
      createSmtpMailer({
        smtpUrl,
        from: "Jobist <no-reply@example.com>",
        publicUrl: "https://jobist.example",
        verificationTtlSeconds: 3600,
      }).send(mail),
    );
    expect(raw).toContain("From: Jobist <no-reply@example.com>");
    expect(raw).toMatch(/^X-Mailjet-TrackClick: 0\r$/im);
    expect(raw).toMatch(/^X-Mailjet-TrackOpen: 0\r$/im);
    expect(raw).toContain("Content-Type: text/plain");
    expect(raw).toContain("Content-Type: text/html");
    expect(raw).toMatch(/^Content-Id: <logo@jobist>\r$/im);
    expect(raw).toContain("Content-Disposition: inline");
  });
});
