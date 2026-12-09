import home from "../public/index.html";
import consentlane from "../public/consentlane.html";

const CANONICAL_HOST = "thomassodon.com";

const PAGES = {
  "/": home,
  "/index.html": home,
  "/consentlane": consentlane,
  "/consentlane/": consentlane,
};

export default {
  async fetch(request) {
    const url = new URL(request.url);

    if (url.hostname === `www.${CANONICAL_HOST}`) {
      url.hostname = CANONICAL_HOST;
      return Response.redirect(url.toString(), 301);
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
