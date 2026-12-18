/** What is read from a job posting. Every field is optional: those the page does not show are left out. */
export interface Posting {
  company?: string | undefined;
  position?: string | undefined;
  location?: string | undefined;
  salary?: string | undefined;
  /** Full text of the posting, as plain text. */
  description?: string | undefined;
}

/**
 * A regular expression as text, always case-insensitive: the configuration is plain data, so that a server can send it
 * as JSON.
 */
export type Pattern = string;

/** A CSS selector; with `match`, only the elements whose text matches count (for items nothing else tells apart). */
export type TextSelector = string | { select: string; match: Pattern };

/**
 * Where a field is in the page, as CSS selectors (`#id`, `.class`, `[data-testid="…"]`…):
 * - one selector: the first element it matches that has text;
 * - a list: the same, trying each selector in order until one gives text;
 * - `join`: the text of every selector that gives some, put together with `separator`.
 *
 * Prefer ids and data-* attributes: many sites generate their class names, which change with every release.
 */
export type FieldSelector = TextSelector | TextSelector[] | { join: TextSelector[]; separator: string };

/**
 * Describes where one job site shows each field. Fields without a selector, or whose selectors find nothing, keep what
 * the generic parser read. Add one as a folder in sites/ and list it in sites/index.ts.
 */
export interface SiteConfig {
  /** Short identifier, e.g. 'welcometothejungle'. */
  id: string;
  /** Domains of the site, subdomains included: 'example.com' also covers 'www.example.com'. */
  hosts: string[];
  /** Paths of the job pages. Default: every page of the site. */
  path?: Pattern;
  selectors: Partial<Record<keyof Posting, FieldSelector>>;
  /** Texts that mean "no value" on this site, e.g. "Salary: not specified". */
  ignore?: Pattern;
  /**
   * The posting's own address, for sites that also show postings inside other pages (search results…): it is what is
   * saved, and what tells whether the posting already is. The first rule that matches the page's address gives it,
   * `$1` being what the pattern captured; it must stay on the site. Default: the page's address.
   */
  postingUrl?: { match: Pattern; url: string }[];
}

/** The file a server publishes at {@link SITES_PATH}. */
export interface SitesFile {
  version: 1;
  sites: SiteConfig[];
}
