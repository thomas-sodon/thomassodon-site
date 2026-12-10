# thomassodon.com

Source for [thomassodon.com](https://thomassodon.com/), Thomas Sodon's personal site: static pages with inline CSS and no build step.

| Path | File | What it is |
| --- | --- | --- |
| `/` | `public/index.html` | Home page |
| `/answerable` | `public/answerable.html` | Product page for [answerable-ai-review](https://github.com/thomas-sodon/answerable-ai-review) |
| `/consentlane` | `public/consentlane.html` | ConsentLane, a free App Review consent generator |

## How it's served

A Cloudflare Worker (`src/worker.js`, config in `wrangler.jsonc`) serves the page on the custom domains `thomassodon.com` and `www.thomassodon.com`. It 301-redirects `www` to the bare domain, serves the pages above plus `robots.txt` and `sitemap.xml`, and sends any other path to the home page. The HTML is bundled into the Worker as a text module, so there is no separate asset upload.

## Deploy

CI deploys it: `.github/workflows/deploy.yml` builds the Worker on every pull request (a dry run, no upload), and on every push to `main` deploys it and then checks that the live pages match the commit byte for byte. Run the workflow by hand from the Actions tab to redeploy `main`.

It needs a `CLOUDFLARE_API_TOKEN` repository secret: a Cloudflare API token with Workers Scripts edit, Workers Routes edit and DNS edit on the account in `wrangler.jsonc`, which owns `thomassodon.com`.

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
- The "Work with me" section links to Stripe Payment Links:

| Service | Price | Link |
| --- | --- | --- |
| AI PR review setup | $99 | https://buy.stripe.com/14AfZabnWgcQg6KfvHebu01 |
| Claude agent consult (30 min) | $49 | https://buy.stripe.com/4gM3coajS1hW2fU3MZebu02 |
| Support open source | from $1 | https://buy.stripe.com/6oUaEQ2Rq0dScUyerDebu00 |

To change a price, create a new link in Stripe and replace the URL in `public/index.html`.
