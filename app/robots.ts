import type { MetadataRoute } from 'next';

// The public demo stays out of search engines until the owner signs it off.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', disallow: '/' } };
}
