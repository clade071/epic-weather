/** Public site URL for canonical links, sitemap, and Open Graph. Set in production via NEXT_PUBLIC_SITE_URL. */
export const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");

export const siteName = "Epic Weather";
export const siteTitle = "Cycling route weather — GPX wind & forecast along your ride";
export const siteDescription =
  "Upload a GPX cycling route and get segment-by-segment wind and weather forecasts along your ride using Open-Meteo. Free, private, no API key.";
