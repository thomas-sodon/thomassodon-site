# thomassodon.com

Source for [thomassodon.com](https://thomassodon.com/), Thomas Sodon's personal site: static pages with inline CSS and no build step.

| Path | File | What it is |
| --- | --- | --- |
| `/` | `public/index.html` | Home page |
| `/answerable` | `public/answerable.html` | Product page for [answerable-ai-review](https://github.com/thomas-sodon/answerable-ai-review) |
| `/consentlane` | `public/consentlane.html` | ConsentLane: the free App Review consent generator, plus the hosted-plan preorder and CLI sign-up |
| `/consentlane/guide` | `public/consentlane-guide.html` | Guide to App Review guideline 5.1.2(i) for apps that send data to a third-party AI, linking the generator |
| `/go/consentlane-monthly`, `/go/consentlane-once` | `src/worker.js` | Count a preorder click, then redirect to the Stripe Payment Link |
| `POST /consentlane/signup` | `src/worker.js` | Stores an "email me when the CLI ships" address |

## How it's served

A Cloudflare Worker (`src/worker.js`, config in `wrangler.jsonc`) serves the page on the custom domains `thomassodon.com` and `www.thomassodon.com`. It 301-redirects `www` to the bare domain, serves the pages above plus `robots.txt` and `sitemap.xml`, and sends any other path to the home page. The HTML is bundled into the Worker as a text module, so there is no separate asset upload.

The Worker also counts page loads in a D1 database (binding `DB`, schema in `schema.sql`): one row per UTC day and path. It skips crawlers, link previews, scripts and prefetches, and stores no cookies, IP addresses or user agents. A reload served from the browser cache (5 minutes) isn't counted, so the count sits between unique visitors and raw page loads. If the binding is missing, pages still load and nothing is counted, and sign-ups answer "unavailable".

The ConsentLane page in this repo differs from `index.html` in [thomas-sodon/consent-lane](https://github.com/thomas-sodon/consent-lane): it adds the preorder and sign-up sections. The generator itself is unchanged.

## Deploy

CI deploys it: `.github/workflows/deploy.yml` builds the Worker on every pull request (a dry run, no upload), and on every push to `main` deploys it and then checks that the live pages match the commit byte for byte. Run the workflow by hand from the Actions tab to redeploy `main`.

It needs a `CLOUDFLARE_API_TOKEN` repository secret: a Cloudflare API token with Workers Scripts edit, Workers Routes edit and DNS edit on the account in `wrangler.jsonc`, which owns `thomassodon.com`. If a deploy is refused over the D1 binding, add D1 edit to it as well.

### Once, before the first deploy with the D1 binding

Do this before merging the change that added it, because merging deploys. The pull request build fails while `wrangler.jsonc` still has the placeholder ID, so it can't reach `main` by accident.

```bash
npx wrangler@4 d1 create thomassodon-site
# put the printed database_id in wrangler.jsonc in place of REPLACE_WITH_ID_FROM_wrangler_d1_create, and commit it
npx wrangler@4 d1 execute thomassodon-site --remote --file schema.sql
```

These need a token with D1 edit on the same account.

To deploy from your own machine instead:

```bash
npx wrangler@4 deploy
```

## CI

Pull requests are reviewed by [Answerable](https://github.com/thomas-sodon/answerable-ai-review), pinned to a release commit:

- `.github/workflows/answerable-ai-review.yml` runs the `review` job (Claude reviews the diff and posts findings inline) and then the `replies` job, which fails while any finding is unanswered.
- `.github/workflows/answerable-ai-review-replies.yml` re-runs the `replies` check when someone replies to a finding, so the gate can turn green without another push.

It needs a `CLAUDE_CODE_OAUTH_TOKEN` repository secret. To make findings block merging, add `review` and `replies` as required status checks on `main`.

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

The sign-up count is the easiest of the three to pad. The form has a honeypot field, the Worker refuses posts made from other sites' pages, and it allows about 5 sign-ups a minute from one IP. That slows a script; it does not stop one spread over many addresses. Before applying the 40 sign-up rule, read the list (the last query) and drop obvious junk: bursts in the same minute, throwaway domains, addresses that follow a pattern. Nobody confirms their address, so the launch email should also say how to get off the list.

Preorders are in the Stripe Dashboard: Payment Links shows the payments on each link, and Payments can be filtered by the `source` metadata. When the window ends, give the three numbers to the new-software-idea skill as a re-vet of ConsentLane.
