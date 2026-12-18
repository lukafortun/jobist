import { Type } from 'typebox';
import { Value } from 'typebox/value';
import type { FieldSelector, SiteConfig, TextSelector } from './types';

/** Reads the file of a server, which may be older or newer than the extension: nothing in it is taken for granted. */

const Text = Type.String({ minLength: 1, maxLength: 1000 });
const TextSelectorSchema = Type.Union([Text, Type.Object({ select: Text, match: Text })]);
const FieldSelectorSchema = Type.Union([
  TextSelectorSchema,
  Type.Array(TextSelectorSchema, { maxItems: 20 }),
  Type.Object({ join: Type.Array(TextSelectorSchema, { maxItems: 20 }), separator: Type.String({ maxLength: 20 }) }),
]);

const SiteSchema = Type.Object({
  id: Text,
  hosts: Type.Array(Text, { minItems: 1, maxItems: 50 }),
  path: Type.Optional(Text),
  selectors: Type.Object({
    company: Type.Optional(FieldSelectorSchema),
    position: Type.Optional(FieldSelectorSchema),
    location: Type.Optional(FieldSelectorSchema),
    salary: Type.Optional(FieldSelectorSchema),
    description: Type.Optional(FieldSelectorSchema),
  }),
  ignore: Type.Optional(Text),
  postingUrl: Type.Optional(Type.Array(Type.Object({ match: Text, url: Text }), { maxItems: 20 })),
});

const FileSchema = Type.Object({ version: Type.Literal(1), sites: Type.Array(Type.Unknown(), { maxItems: 500 }) });

const compiles = (pattern: string | undefined): boolean => {
  try {
    new RegExp(pattern ?? '');
    return true;
  } catch {
    return false;
  }
};

/** The selectors of a field, whatever its form. */
const textSelectors = (field: FieldSelector): TextSelector[] => {
  if (Array.isArray(field)) return field;
  return typeof field === 'object' && 'join' in field ? field.join : [field];
};

/** Every pattern of a site, wherever it is. */
const patterns = ({ path, ignore, postingUrl = [], selectors }: SiteConfig) => [
  path,
  ignore,
  ...postingUrl.map(({ match }) => match),
  ...Object.values(selectors)
    .flatMap(textSelectors)
    .map((selector) => (typeof selector === 'string' ? undefined : selector.match)),
];

/**
 * The sites of a parsed file, or `null` if it is not one (another version, a server without it answering with a page…).
 * Sites that are not valid are left out, the others kept. An empty list is valid: the server turned every site off.
 */
export const readSitesFile = (file: unknown): SiteConfig[] | null => {
  if (!Value.Check(FileSchema, file)) return null;
  return file.sites.filter((site): site is SiteConfig => Value.Check(SiteSchema, site) && patterns(site).every(compiles));
};
