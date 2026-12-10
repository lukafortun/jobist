/** Short form of a posting URL for the table: host without `www.` and the first path segment, e.g. `hellowork.com/emploi/…`. */
export const shortUrl = (url: string): string => {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return url;
  }
  const host = parsed.hostname.replace(/^www\./, '');
  const [first, ...rest] = parsed.pathname.split('/').filter(Boolean);
  if (first === undefined) return host;
  return rest.length > 0 || parsed.search !== '' ? `${host}/${first}/…` : `${host}/${first}`;
};
