import home from "../public/index.html";
import consentlane from "../public/consentlane.html";
import answerable from "../public/answerable.html";
import consentlaneGuide from "../public/consentlane-guide.html";

const CANONICAL_HOST = "thomassodon.com";
const ORIGIN = `https://${CANONICAL_HOST}`;

const INDEXNOW_KEY = "319b8cac030b473caf82d57a4f96fabb";

const ROBOTS = `User-agent: *
Allow: /
Disallow: /go/

Sitemap: https://thomassodon.com/sitemap.xml
`;

const SITEMAP = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://thomassodon.com/</loc><lastmod>2026-12-09</lastmod></url>
  <url><loc>https://thomassodon.com/consentlane</loc><lastmod>2026-12-10</lastmod></url>
  <url><loc>https://thomassodon.com/answerable</loc><lastmod>2026-12-10</lastmod></url>
  <url><loc>https://thomassodon.com/consentlane/guide</loc><lastmod>2026-12-11</lastmod></url>
</urlset>
`;

const TEXT_FILES = {
  "/robots.txt": [ROBOTS, "text/plain; charset=utf-8"],
  "/sitemap.xml": [SITEMAP, "application/xml; charset=utf-8"],
  [`/${INDEXNOW_KEY}.txt`]: [INDEXNOW_KEY, "text/plain; charset=utf-8"],
};

// Each page is counted under its first path, so "/consentlane/" and
// "/consentlane" add to the same row.
const PAGES = {
  "/": [home, "/"],
  "/index.html": [home, "/"],
  "/consentlane": [consentlane, "/consentlane"],
  "/consentlane/": [consentlane, "/consentlane"],
  "/consentlane/guide": [consentlaneGuide, "/consentlane/guide"],
  "/consentlane/guide/": [consentlaneGuide, "/consentlane/guide"],
  "/answerable": [answerable, "/answerable"],
  "/answerable/": [answerable, "/answerable"],
};

// Preorder buttons link here, so a click is counted before the Stripe checkout.
const PREORDER_LINKS = {
  "/go/consentlane-monthly": "https://buy.stripe.com/eVqaEQajSbWA07M97jebu04",
  "/go/consentlane-once": "https://buy.stripe.com/3cI7sEfEc6Cg5s64R3ebu05",
};

// "Email me when it ships" forms: the path they post to, the list name stored
// with each address, and the page to send a browser back to.
const SIGNUPS = {
  "/consentlane/signup": { list: "consentlane-cli", page: "/consentlane" },
};

// Crawlers, link previews, uptime monitors and scripts are not visitors.
const NOT_A_VISITOR =
  /bot|crawl|spider|slurp|archiver|preview|facebookexternalhit|embedly|whatsapp|telegram|discord|skype|curl|wget|python|httpclient|okhttp|go-http|java\/|axios|node-fetch|undici|headless|lighthouse|pagespeed|monitor|uptime|pingdom|statuscake/i;

const EMAIL = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']{2,}$/;

function isVisitor(request) {
  if (request.method !== "GET") return false;
  const ua = request.headers.get("user-agent") || "";
  if (!ua || NOT_A_VISITOR.test(ua)) return false;
  const purpose = `${request.headers.get("sec-purpose") || ""} ${request.headers.get("purpose") || ""}`;
  return !/prefetch|prerender/i.test(purpose);
}

// Adds one to today's count for a path. Stores the UTC day, the path and a
// count, nothing about the visitor.
async function countView(env, path) {
  if (!env.DB) return;
  const day = new Date().toISOString().slice(0, 10);
  await env.DB.prepare(
    "INSERT INTO page_views (day, path, views) VALUES (?1, ?2, 1) " +
      "ON CONFLICT (day, path) DO UPDATE SET views = views + 1",
  )
    .bind(day, path)
    .run();
}

function count(request, env, ctx, path) {
  if (!isVisitor(request)) return;
  ctx.waitUntil(countView(env, path).catch((err) => console.error("count failed", path, err)));
}

function signupReply(request, page, status) {
  const wantsJson = (request.headers.get("accept") || "").includes("application/json");
  if (wantsJson) {
    const code =
      status === "ok" ? 200
      : status === "invalid" ? 400
      : status === "forbidden" ? 403
      : status === "busy" ? 429
      : 503;
    return new Response(JSON.stringify({ ok: status === "ok", status }), {
      status: code,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
    });
  }
  return new Response(null, {
    status: 303,
    headers: { location: `${page}?signup=${status}#cli`, "cache-control": "no-store" },
  });
}

// Which of #cliMsg's data-* messages each ?signup=<status> shows. The text
// lives once, on #cliMsg in the page, where its inline script reads it too.
// A Map, so a crafted status such as "constructor" finds nothing inherited.
const SIGNUP_RESULTS = new Map([
  ["ok", "ok"],
  ["invalid", "invalid"],
  ["busy", "busy"],
  ["unavailable", "unavailable"],
  ["forbidden", "unavailable"],
]);

// Serves a page with the sign-up result already written into #cliMsg, so the
// redirect after a no-JS form post shows whether it worked. Unknown statuses
// get the "unavailable" message, the same as the page script's show().
function withSignupResult(html, status) {
  const key = SIGNUP_RESULTS.get(status) || "unavailable";
  const page = new Response(html, {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });
  return new HTMLRewriter()
    .on("#cliMsg", {
      element(el) {
        const text = el.getAttribute(`data-${key}`);
        if (text) el.setInnerContent(text);
        el.setAttribute("data-state", key === "ok" ? "ok" : "err");
      },
    })
    .transform(page);
}

const MAX_SIGNUP_BYTES = 4096;

// Reads at most `max` bytes of the body, or returns null if it is longer.
// Counts what arrives rather than trusting Content-Length, which a chunked
// upload doesn't send, so a large body is never buffered whole.
async function readBody(request, max) {
  const declared = request.headers.get("content-length");
  if (declared !== null && !(Number(declared) <= max)) return null;
  if (!request.body) return new Uint8Array(0);
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const body = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    body.set(chunk, at);
    at += chunk.byteLength;
  }
  return body;
}

async function handleSignup(request, env, url, signup) {
  // Browsers send Origin on a form post; only this site's own pages may post.
  const origin = request.headers.get("origin");
  if (origin && origin !== url.origin) return signupReply(request, signup.page, "forbidden");

  const body = await readBody(request, MAX_SIGNUP_BYTES);
  if (body === null) return signupReply(request, signup.page, "invalid");

  let form;
  try {
    const type = request.headers.get("content-type") || "";
    form = await new Response(body, { headers: { "content-type": type } }).formData();
  } catch {
    return signupReply(request, signup.page, "invalid");
  }

  // A hidden field people never see; anything that fills it in is a bot.
  // It gets the same answer as a person so it learns nothing.
  if (String(form.get("website") || "") !== "") return signupReply(request, signup.page, "ok");

  const email = String(form.get("email") || "").trim().toLowerCase();
  if (email.length > 254 || !EMAIL.test(email)) return signupReply(request, signup.page, "invalid");

  // A few sign-ups a minute per IP is plenty for people and slows a script
  // that would pad the count the stop rule reads. The IP is only a counter key
  // and is never stored. Without the binding, or if the limiter errors, the
  // sign-up goes ahead: losing a real address is worse than one extra row.
  if (env.SIGNUP_LIMIT) {
    const ip = request.headers.get("cf-connecting-ip") || "unknown";
    let allowed = true;
    try {
      ({ success: allowed } = await env.SIGNUP_LIMIT.limit({ key: `${signup.list}:${ip}` }));
    } catch (err) {
      console.error("signup limit failed", signup.list, err);
    }
    if (allowed === false) return signupReply(request, signup.page, "busy");
  }

  if (!env.DB) return signupReply(request, signup.page, "unavailable");
  try {
    await env.DB.prepare(
      "INSERT OR IGNORE INTO signups (list, email, created_at) VALUES (?1, ?2, ?3)",
    )
      .bind(signup.list, email, new Date().toISOString())
      .run();
  } catch (err) {
    console.error("signup failed", signup.list, err);
    return signupReply(request, signup.page, "unavailable");
  }
  return signupReply(request, signup.page, "ok");
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.hostname === `www.${CANONICAL_HOST}`) {
      url.hostname = CANONICAL_HOST;
      return Response.redirect(url.toString(), 301);
    }

    const signup = SIGNUPS[url.pathname];
    if (signup) {
      if (request.method !== "POST") return Response.redirect(`${ORIGIN}${signup.page}`, 302);
      return handleSignup(request, env, url, signup);
    }

    const file = TEXT_FILES[url.pathname];
    if (file) {
      return new Response(file[0], {
        headers: { "content-type": file[1], "cache-control": "public, max-age=3600" },
      });
    }

    const checkout = PREORDER_LINKS[url.pathname];
    if (checkout) {
      count(request, env, ctx, url.pathname);
      return new Response(null, {
        status: 302,
        headers: { location: checkout, "cache-control": "no-store", "x-robots-tag": "noindex" },
      });
    }

    const page = PAGES[url.pathname];
    if (page) {
      // The reload after a no-JS sign-up (?signup=...) isn't a new visit.
      const signupStatus = url.searchParams.get("signup");
      if (signupStatus !== null) return withSignupResult(page[0], signupStatus);
      count(request, env, ctx, page[1]);
      return new Response(page[0], {
        headers: {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "public, max-age=300",
        },
      });
    }

    return Response.redirect(`${ORIGIN}/`, 302);
  },
};
