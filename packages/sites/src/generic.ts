import { readJobPosting } from './jsonld';
import { meta } from './text';
import type { Posting } from './types';

/**
 * Parser used on every page, under the site's own: the schema.org JobPosting if the page has one, else the page's
 * title as the position. Site parsers override what it finds.
 */
export const parseGeneric = (doc: Document): Posting => {
  const posting = readJobPosting(doc);
  return { ...posting, position: posting.position ?? meta(doc, 'og:title') ?? (doc.title.trim() || undefined) };
};
