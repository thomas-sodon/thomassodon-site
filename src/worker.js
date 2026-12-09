import html from "../public/index.html";

const CANONICAL_HOST = "thomassodon.com";

export default {
  async fetch(request) {
    const url = new URL(request.url);

    if (url.hostname === `www.${CANONICAL_HOST}`) {
      url.hostname = CANONICAL_HOST;
      return Response.redirect(url.toString(), 301);
    }

    if (url.pathname === "/" || url.pathname === "/index.html") {
      return new Response(html, {
        headers: {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "public, max-age=300",
        },
      });
    }

    return Response.redirect(`https://${CANONICAL_HOST}/`, 302);
  },
};
