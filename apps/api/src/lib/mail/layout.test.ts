import { describe, expect, it } from "vitest";
import { renderMail } from "./layout";

const content = {
  to: "ada@example.com",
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
