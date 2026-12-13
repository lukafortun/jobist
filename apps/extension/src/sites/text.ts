/** Helpers for parsers: reading text out of a page without losing its line breaks. */

const BLOCKS = new Set(['P', 'DIV', 'LI', 'UL', 'OL', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'SECTION', 'ARTICLE', 'TR']);

/**
 * Text of an element, with a line break after each block (paragraph, list item, heading…) and each <br>. Buttons inside
 * it ("See more") are left out.
 */
export const textOf = (node: Node | null | undefined): string => {
  if (!node) return '';
  const parts: string[] = [];
  const walk = (current: Node) => {
    if (current.nodeType === 3) {
      parts.push(current.textContent ?? '');
      return;
    }
    if (current.nodeName === 'BR') parts.push('\n');
    if (current.nodeName === 'SCRIPT' || current.nodeName === 'STYLE') return;
    if (current.nodeName === 'BUTTON' && current !== node) return;
    current.childNodes.forEach(walk);
    if (BLOCKS.has(current.nodeName)) parts.push('\n');
  };
  walk(node);
  return clean(parts.join(''));
};

/** Plain text of an HTML fragment (JSON-LD descriptions are HTML). Parsed inertly: nothing in it runs. */
export const htmlToText = (html: string): string =>
  textOf(new DOMParser().parseFromString(html, 'text/html').body);

/** Collapses spaces, keeps at most one empty line between paragraphs, trims. */
export const clean = (text: string): string =>
  text
    .replace(/[ \t\u00a0]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

/** Content of a <meta property|name="…">, or undefined. */
export const meta = (doc: Document, name: string): string | undefined => {
  const content = doc.querySelector(`meta[property="${name}"], meta[name="${name}"]`)?.getAttribute('content')?.trim();
  return content === '' ? undefined : content;
};
