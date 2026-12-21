import { describe, expect, it } from "vitest";
import { renderMail, type MailContent } from "./layout";

const content: MailContent = {
  to: "ada@example.com",
  locale: "en",
  subject: "Subject",
  title: "Title",
  intro: ["First <b>&</b> foremost."],
  action: { label: "Open", url: 'https://jobist.example/verify?a=1&b="2"#token=42' },
  notes: ["Note."],
  publicUrl: "https://jobist.example",
};

describe("renderMail", () => {
  it("says the same in plain text", () => {
    expect(renderMail(content).text).toBe(
      `Title\n\nFirst <b>&</b> foremost.\n\nOpen:\n${content.action.url}\n\nNote.\n\n-- \nJobist, https://jobist.example`,
    );
  });

  it("translates what it adds around the content", () => {
    const { html, text } = renderMail({ ...content, locale: "fr" });
    expect(html).toContain('<html lang="fr">');
    expect(html).toContain("Le bouton ne fonctionne pas\u00a0?");
    expect(html).toContain("Envoyé par");
    expect(html).not.toMatch(/Button not working|Sent by/);
    expect(text).toContain(`Open\u00a0:\n${content.action.url}`);
  });

  it("escapes the content in the HTML", () => {
    const { html } = renderMail(content);
    expect(html).toContain("First &lt;b&gt;&amp;&lt;/b&gt; foremost.");
    expect(html).toContain('href="https://jobist.example/verify?a=1&amp;b=&quot;2&quot;#token=42"');
  });

  it("loads nothing from the network: opening the email must not be visible to anyone", () => {
    const { html } = renderMail(content);
    expect([...html.matchAll(/src="([^"]*)"/g)].map((match) => match[1])).toEqual(["cid:logo@jobist"]);
    expect(html).not.toMatch(/url\(|<link|@import/);
  });
});
