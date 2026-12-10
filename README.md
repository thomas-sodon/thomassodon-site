# thomassodon.com

Source for [thomassodon.com](https://thomassodon.com/), Thomas Sodon's personal site: static pages in `public/` with inline CSS and no build step.

| Path | What it is |
| --- | --- |
| `/` | The home page, `public/index.html` |
| `/consentlane` | ConsentLane, `public/consentlane.html`: the free generator plus the hosted-plan preorder and CLI sign-up |
| `/go/consentlane-monthly`, `/go/consentlane-once` | Count a preorder click, then redirect to the Stripe Payment Link |
| `POST /consentlane/signup` | Stores an "email me when the CLI ships" address |

## How it's served

A Cloudflare Worker (`src/worker.js`, config in `wrangler.jsonc`) serves the pages on the custom domains `thomassodon.com` and `www.thomassodon.com`. It 301-redirects `www` to the bare domain and sends any other path to the home page. The HTML is bundled into the Worker as a text module, so there is no separate asset upload.

The Worker also counts page loads in a D1 database (binding `DB`, schema in `schema.sql`): one row per UTC day and path. It skips crawlers, link previews, scripts and prefetches, and stores no cookies, IP addresses or user agents. A reload served from the browser cache (5 minutes) isn't counted, so the count sits between unique visitors and raw page loads. If the binding is missing, pages still load and nothing is counted, and sign-ups answer "unavailable".

The ConsentLane page in this repo differs from `index.html` in [thomas-sodon/consent-lane](https://github.com/thomas-sodon/consent-lane): it adds the preorder and sign-up sections. The generator itself is unchanged.

## Deploy

First deploy after the D1 change, once:

```bash
npx wrangler@4 d1 create thomassodon-site
# paste the printed database_id into wrangler.jsonc in place of REPLACE_WITH_ID_FROM_wrangler_d1_create
npx wrangler@4 d1 execute thomassodon-site --remote --file schema.sql
```

Then, every time:

```bash
npx wrangler@4 deploy
```

This needs a Cloudflare API token with Workers Scripts edit, Workers Routes edit, DNS edit and D1 edit on the account that owns `thomassodon.com`. Deploys fail while the placeholder database ID is in `wrangler.jsonc`, so the preorder test can't go live with counting switched off.

## Contact and payments

- Public contact address: contact@thomassodon.com (Cloudflare Email Routing forwards it to Thomas's inbox).
- The "Work with me" section and the ConsentLane page link to Stripe Payment Links:

| Service | Price | Link |
| --- | --- | --- |
| AI PR review setup | $99 | https://buy.stripe.com/14AfZabnWgcQg6KfvHebu01 |
| Claude agent consult (30 min) | $49 | https://buy.stripe.com/4gM3coajS1hW2fU3MZebu02 |
| Support open source | from $1 | https://buy.stripe.com/6oUaEQ2Rq0dScUyerDebu00 |
| ConsentLane: support | from $1 | https://donate.stripe.com/28E8wIbnW5yc6wagzLebu03 |
| ConsentLane hosted plan: first month (preorder) | $19 once | https://buy.stripe.com/eVqaEQajSbWA07M97jebu04 |
| ConsentLane one-time: one app, 90 days (preorder) | $39 once | https://buy.stripe.com/3cI7sEfEc6Cg5s64R3ebu05 |

To change a price, create a new link in Stripe and replace the URL in the page, or in `PREORDER_LINKS` in `src/worker.js` for the preorder links. Both preorder links are one-time payments with metadata `source=consentlane-preorder` and `plan=monthly` or `plan=one-time`. Nothing recurs. The page promises a full refund on request before launch, and a full refund for every preorder if the hosted plan isn't live by March 31, 2027.

## The ConsentLane preorder test

The test comes from the ConsentLane brief in [new-software-idea](https://github.com/thomas-sodon/new-software-idea) (`ideas/2026-12-04-consentlane.md`). Its window is 21 days from the first post (an App Saturday post on r/iOSProgramming, forum replies where the rules allow, one Show HN). Stop if, by day 21:

- fewer than 5 card preorders from the first 500 unique visitors, or
- fewer than 1 preorder per 200 visitors across the $19 and $39 options combined, or
- fewer than 40 sign-ups for the free CLI.

Reading the numbers (replace the date with the day of the first post):

```bash
# Visitors to the page, and clicks on each preorder button
npx wrangler@4 d1 execute thomassodon-site --remote --command \
  "SELECT path, SUM(views) AS views FROM page_views WHERE day >= '2026-12-11' GROUP BY path"

# CLI sign-ups
npx wrangler@4 d1 execute thomassodon-site --remote --command \
  "SELECT COUNT(*) AS signups FROM signups WHERE list = 'consentlane-cli'"

# Everyone to email when the CLI ships
npx wrangler@4 d1 execute thomassodon-site --remote --command \
  "SELECT email, created_at FROM signups WHERE list = 'consentlane-cli' ORDER BY created_at"
```

Preorders are in the Stripe Dashboard: Payment Links shows the payments on each link, and Payments can be filtered by the `source` metadata. When the window ends, give the three numbers to the new-software-idea skill as a re-vet of ConsentLane.
