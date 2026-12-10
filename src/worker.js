import home from "../public/index.html";
import consentlane from "../public/consentlane.html";
import answerable from "../public/answerable.html";

const CANONICAL_HOST = "thomassodon.com";

const INDEXNOW_KEY = "319b8cac030b473caf82d57a4f96fabb";

const ROBOTS = `User-agent: *
Allow: /

Sitemap: https://thomassodon.com/sitemap.xml
`;

const SITEMAP = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://thomassodon.com/</loc><lastmod>2026-12-10</lastmod></url>
  <url><loc>https://thomassodon.com/consentlane</loc><lastmod>2026-12-09</lastmod></url>
  <url><loc>https://thomassodon.com/answerable</loc><lastmod>2026-12-10</lastmod></url>
</urlset>
`;

const TEXT_FILES = {
  "/robots.txt": [ROBOTS, "text/plain; charset=utf-8"],
  "/sitemap.xml": [SITEMAP, "application/xml; charset=utf-8"],
  [`/${INDEXNOW_KEY}.txt`]: [INDEXNOW_KEY, "text/plain; charset=utf-8"],
};

const PAGES = {
  "/": home,
  "/index.html": home,
  "/consentlane": consentlane,
  "/consentlane/": consentlane,
  "/answerable": answerable,
  "/answerable/": answerable,
};

export default {
  async fetch(request) {
    const url = new URL(request.url);

    if (url.hostname === `www.${CANONICAL_HOST}`) {
      url.hostname = CANONICAL_HOST;
      return Response.redirect(url.toString(), 301);
    }

    const file = TEXT_FILES[url.pathname];
    if (file) {
      return new Response(file[0], {
        headers: { "content-type": file[1], "cache-control": "public, max-age=3600" },
      });
    }

    const page = PAGES[url.pathname];
    if (page) {
      return new Response(page, {
        headers: {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "public, max-age=300",
        },
      });
    }

    return Response.redirect(`https://${CANONICAL_HOST}/`, 302);
  },
};
