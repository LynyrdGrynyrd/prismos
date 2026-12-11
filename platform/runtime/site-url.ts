const FALLBACK = 'http://localhost:3000';

/**
 * The deployment's public URL, the base of share-card links (`PRISMOS_SITE_URL`). Unset, it is localhost.
 * A value that is not an http(s) URL is logged and replaced by localhost: a share link is not worth
 * failing every page for.
 */
export function siteUrl(): URL {
  const value = process.env.PRISMOS_SITE_URL;
  if (!value) return new URL(FALLBACK);
  if (URL.canParse(value)) {
    const url = new URL(value);
    if (url.protocol === 'https:' || url.protocol === 'http:') return url;
  }
  console.error(`PRISMOS_SITE_URL must be an http(s) URL such as https://prismos.example.com, not "${value}"; share links use ${FALLBACK}.`);
  return new URL(FALLBACK);
}
