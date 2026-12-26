const FALLBACK = 'http://localhost:3000';

/**
 * The deployment's public URL, the base of share-card links: `PIPPIN_SITE_URL`, or what Netlify says of a
 * site it hosts. Without either, it is localhost.
 * A value that is not an http(s) URL is logged and replaced by localhost: a share link is not worth
 * failing every page for.
 */
export function siteUrl(): URL {
  // Many hosts set a URL variable. Netlify's comes with the site's id.
  const value = process.env.PIPPIN_SITE_URL || (process.env.SITE_ID ? process.env.URL : undefined);
  if (!value) return new URL(FALLBACK);
  if (URL.canParse(value)) {
    const url = new URL(value);
    if (url.protocol === 'https:' || url.protocol === 'http:') return url;
  }
  console.error(`PIPPIN_SITE_URL must be an http(s) URL such as https://pippin.example.com, not "${value}"; share links use ${FALLBACK}.`);
  return new URL(FALLBACK);
}
