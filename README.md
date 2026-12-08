# toesinthesand-site

Source for [toesinthesand.xyz](https://www.toesinthesand.xyz/): a single static page, `index.html`, with inline CSS and no build step.

## Deploy

Upload `index.html` to the site's host (it is currently served through Cloudflare). If you use Cloudflare Pages, point it at this repository with no build command and `/` as the output directory.

## Payment links

The "Work with us" section links to Stripe Payment Links on the Toes In The Sand account:

| Service | Price | Link |
| --- | --- | --- |
| AI PR review setup | $99 | https://buy.stripe.com/14AfZabnWgcQg6KfvHebu01 |
| Claude agent consult (30 min) | $49 | https://buy.stripe.com/4gM3coajS1hW2fU3MZebu02 |
| Support open source | from $1 | https://buy.stripe.com/6oUaEQ2Rq0dScUyerDebu00 |

To change a price, create a new link in Stripe and replace the URL in `index.html`.
