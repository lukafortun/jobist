import { htmlToText } from './text';
import type { Posting } from './types';

/**
 * Reads the schema.org JobPosting that many job sites embed for search engines (<script type="application/ld+json">).
 * Google asks for it to list jobs, so it is the most reliable source on most sites.
 */

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null;
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : value === undefined ? [] : [value]);
const str = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() ? value.trim() : typeof value === 'number' ? String(value) : undefined;

const isJobPosting = (node: Json) => list(node['@type']).includes('JobPosting');

/** Every JSON-LD node of the page, @graph and arrays flattened. Invalid blocks are skipped. */
const nodes = (doc: Document): Json[] =>
  [...doc.querySelectorAll('script[type="application/ld+json"]')].flatMap((script) => {
    try {
      return list(JSON.parse(script.textContent)).flatMap((node) =>
        isObject(node) ? [node, ...list(node['@graph']).filter(isObject)] : [],
      );
    } catch {
      return [];
    }
  });

const place = (location: unknown): string | undefined => {
  if (!isObject(location)) return str(location);
  const address = location.address;
  if (!isObject(address)) return str(address) ?? str(location.name);
  const country = isObject(address.addressCountry) ? address.addressCountry.name : address.addressCountry;
  return [str(address.addressLocality), str(country)].filter(Boolean).join(', ') || undefined;
};

const UNITS: Record<string, string> = { HOUR: 'hour', DAY: 'day', WEEK: 'week', MONTH: 'month', YEAR: 'year' };

/** "45000–55000 EUR / year" from a MonetaryAmount. */
const salary = (amount: unknown): string | undefined => {
  if (!isObject(amount)) return str(amount);
  const value = isObject(amount.value) ? amount.value : amount;
  const min = str(value.minValue);
  const max = str(value.maxValue);
  const exact = str(value.value);
  const range = min && max && min !== max ? `${min}–${max}` : (exact ?? min ?? max);
  if (!range) return undefined;
  const unit = UNITS[str(value.unitText)?.toUpperCase() ?? ''];
  return [range, str(amount.currency)].filter(Boolean).join(' ') + (unit ? ` / ${unit}` : '');
};

/** Plain text of a JobPosting field that may be HTML. */
const jobText = (value: unknown): string | undefined => {
  const html = str(value);
  return html && htmlToText(html);
};

/** The description, then the profile wanted when the site gives it apart without repeating it. */
const fullDescription = (job: Json): string | undefined => {
  const description = jobText(job.description);
  const profile = jobText(job.qualifications);
  if (!description || !profile) return description ?? profile;
  return description.includes(profile) ? description : `${description}\n\n${profile}`;
};

/** The page's JobPosting, if it has one. */
export const readJobPosting = (doc: Document): Posting => {
  const job = nodes(doc).find(isJobPosting);
  if (!job) return {};
  const organization = job.hiringOrganization;
  const remote = str(job.jobLocationType) === 'TELECOMMUTE' ? 'Remote' : undefined;
  return {
    position: str(job.title),
    company: isObject(organization) ? str(organization.name) : str(organization),
    location: list(job.jobLocation).map(place).find(Boolean) ?? remote,
    salary: salary(job.baseSalary),
    description: fullDescription(job),
  };
};
