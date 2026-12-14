import { textOf } from './text';
import type { FieldSelector, Posting, SiteParser, TextSelector } from './types';

/** Runs the addons: finds the one for a page, and reads the fields its selectors point to. */

export const matchesSite = ({ hosts, path }: SiteParser, url: URL): boolean =>
  hosts.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`)) &&
  (path === undefined || path.test(url.pathname));

/** The fields of the posting found by the site's selectors. */
export const readSelectors = (doc: Document, { selectors, ignore }: SiteParser): Posting => {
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
      .find((text) => text !== '' && !ignore?.test(text) && (match?.test(text) ?? true));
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
