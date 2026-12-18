import { textOf } from './text';
import type { FieldSelector, Pattern, Posting, SiteConfig, TextSelector } from './types';

/** Runs the site configurations: finds the one for a page, and reads the fields its selectors point to. */

const matches = (pattern: Pattern, text: string) => new RegExp(pattern, 'i').test(text);

const onSite = ({ hosts }: SiteConfig, url: URL): boolean =>
  hosts.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`));

export const matchesSite = (site: SiteConfig, url: URL): boolean =>
  onSite(site, url) && (site.path === undefined || matches(site.path, url.pathname));

/** The posting's own address, from the first rule that matches the page's; undefined if none does. */
export const readPostingUrl = (site: SiteConfig, url: URL): string | undefined => {
  for (const { match, url: template } of site.postingUrl ?? []) {
    const captured = new RegExp(match, 'i').exec(url.href)?.[1];
    if (captured === undefined) continue;
    const address = URL.parse(template.replace('$1', () => encodeURIComponent(captured)));
    // It is saved, then opened from the vault: never an address outside the site.
    return address?.protocol === 'https:' && onSite(site, address) ? address.href : undefined;
  }
  return undefined;
};

/** The fields of the posting found by the site's selectors. */
export const readSelectors = (doc: Document, { selectors, ignore }: SiteConfig): Posting => {
  /** First text a selector gives. An invalid selector gives none: it must not cost the other fields. */
  const first = (selector: TextSelector, multiline: boolean): string | undefined => {
    const { select, match } = typeof selector === 'string' ? { select: selector, match: undefined } : selector;
    let elements: Element[];
    try {
      elements = [...doc.querySelectorAll(select)];
    } catch {
      return undefined;
    }
    return elements
      .map((element) => (multiline ? textOf(element) : textOf(element).replace(/\s+/g, ' ')))
      .find((text) => text !== '' && !(ignore && matches(ignore, text)) && (!match || matches(match, text)));
  };

  const read = (field: FieldSelector, multiline: boolean): string | undefined => {
    if (typeof field === 'string' || 'select' in field) return first(field, multiline);
    const texts = (Array.isArray(field) ? field : field.join)
      .map((selector) => first(selector, multiline))
      .filter((text) => text !== undefined);
    return Array.isArray(field) ? texts[0] : texts.join(field.separator);
  };

  return Object.fromEntries(
    Object.entries(selectors).map(([name, field]) => [name, read(field, name === 'description')]),
  );
};
