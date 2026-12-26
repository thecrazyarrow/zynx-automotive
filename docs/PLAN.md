# Build plan

Phases 1 and 2 are done. The store is built on the branch `claude/epic-pasteur-42nwan`; `main` is still the plain HTML site that is live.

## The approach

Convert the two hand-written pages to **Astro** with static output, so the header, footer and product pages come from templates.
The existing pages keep their exact markup, styles and scripts.

Tested in a throwaway copy with Astro 7.5.3 on Node 22.24:

| Question | Result |
|---|---|
| Do `style.css`, `part.js` and `quote.js` come through unchanged? | Yes, byte for byte, when kept in `public/assets/` |
| Does `/quote.html` keep its address? | Yes |
| Does the converted site look the same? | Yes. 2,310 elements across six screen sizes: none moved or changed style |
| Does a product with a wrong value stop the build? | Yes, naming the field |
| Can our own check stop the build (samples still published)? | Yes |

Settings that matter: `compressHTML: false` (the default removes spaces between words in inline tags), `style.css` linked and never
imported (importing would rewrite it), existing scripts marked `is:inline`, page files named `shop.html` so `/shop` works without a redirect.

## Hosting

GitHub's terms say Pages is not allowed to be used "to run your online business, e-commerce site". The current brochure site is
one thing; a shop with a cart is another. Payments (Phase 5) also need server code, which GitHub Pages cannot run.

**Recommendation: build the store for Cloudflare Pages and switch the address once, when the store is approved.**
The site at zynx.thecrazyarrow.com stays exactly as it is until then, and every phase gets its own preview address.
Rolling back means pointing the address at GitHub again.

`main` publishes straight to the live site today. **The Astro version must not be merged into `main` while that is so**, because the
home page would disappear.

## Where things go

```
public/            CNAME, robots.txt, assets/ (style.css, part.js, quote.js, logo, favicon: unchanged; store.css: new)
src/config.js      store mode, WhatsApp, email, social links, shipping fee, legal details
src/content/       products/<slug>/product.json with its photos, projects/<slug>/index.md
src/data/          vehicles, categories, materials
src/lib/           small tested modules: rules, what the shopper sees, cart, filters, money, messages, checkout/
src/layouts/       the shared page frame
src/components/    header, footer, logo, product card, form parts
src/pages/         one file per address
```

**Adding a product = one folder with one `product.json` and its photos.**

The brief's product shape has no field for some things its pages show. Adding: `addedOn` (newest first), `finish`, `care`, `video`,
`universal` (fits anything), `published`.

## What a shopper sees

The stricter of store mode and product status always wins.

| Product status | coming-soon mode | enquiry mode | live mode |
|---|---|---|---|
| `coming-soon` | Notify me | Notify me | Notify me |
| `available` | Notify me | Add to cart, order on WhatsApp | Add to cart, pay online |
| `made-to-order` | Notify me | Add to cart with lead time, order on WhatsApp | Add to cart with lead time, pay online |
| `sold-out` | Sold out, Notify me | Sold out, Notify me | Sold out, Notify me |

- A product with no price shows "Price coming soon" and cannot go in the cart.
- In coming-soon mode the cart icon is hidden, and the cart and checkout pages say the shop is not open yet.
- Until there is a WhatsApp number or email, "Notify me" has nowhere to go, so it stays switched off, as the quote form is today.
- A website cannot see whether a WhatsApp message was really sent, so the enquiry page says "Press send in WhatsApp to place your
  order" and keeps the cart.

## Checks that stop a build

Wrong or missing product fields; unknown vehicle or category; missing photo file; two products with the same address; a real product
with no fitment that is not marked universal; a safety-critical word in a product name (brake, steering, suspension, wheel, axle,
footpeg, seatbelt, airbag) without a written note; and in enquiry or live mode, any sample still published or no WhatsApp number.
Live mode also needs a price on everything for sale, confirmed fitment years and finished legal pages.

## Cart and filters

- Plain JavaScript, no framework. The cart is saved in the browser as product, options and quantity. Names and prices always
  come from the current catalogue, so a saved cart can never show an old price without saying so.
- Items that sold out, were removed or lost an option stay visible with the reason and block checkout until fixed.
- Filters live in the address, for example `/shop?type=motorcycle&model=hunter-350&sort=price-asc`. The full grid is in the page
  itself, so it works without JavaScript.

## Packages

`astro` and `@astrojs/sitemap`. Nothing else. No interface kit, no cart or gallery library.

## Phases

| Phase | Work | Done when |
|---|---|---|
| 2 Foundation | Astro conversion as its own step; then shared frame, header with phone menu, footer, config, data, build checks, 6 samples | Existing pages match the baseline exactly after the conversion; the 12 cases above are tested; a build in enquiry mode with samples fails |
| 3 Store | Shop, filters, vehicle and model pages, product pages, cart, checkout, WhatsApp order, and the home page additions | Shared filter links work; an order can be placed by keyboard only; every saved-cart case is tested |
| 4 Content | Custom parts, 3D printing, materials, projects, about, contact, FAQ, policies, 404, search listing details | No broken links; every title unique; samples hidden from Google |
| 5 Payments | Razorpay in test mode through a Cloudflare Function, emails, uploads | Only when asked |
| 6 Launch check | Full test, and a README the owner can follow | Owner adds a test product using only the README |

How the look is protected: `node tools/baseline.js <address> <folder>` takes the same 34 pictures, and
`node tools/compare.js docs/baseline <folder>` reports anything that moved. `node tools/layout.js <address> docs/baseline/layout.json --check`
checks the exact position and style of every element at six sizes, and catches a 2px shift.

## Current scores

Lighthouse, mobile, before any store work. Measured in a container with no graphics card. Traces show almost all of the
home page's 1,060 ms is the processor standing in for one; with 3D off it is 0 ms and the score is 99. A real phone has not been measured.

| Page | Performance | Accessibility | Best practices | SEO |
|---|---|---|---|---|
| Home | 76 (scripts block for 1,060 ms) | 95 (faded process steps are low contrast) | 100 | 100 |
| Quote | 99 | 100 | 100 | 100 |

The brief asks for 90+ everywhere. New pages should reach it. On the home page, sharing the
3D shapes between scenes and preparing the later scenes when the browser is idle saved about 130 ms of start-up in a trial, with every pixel the same.
Worth doing in Phase 6, after a test on a real phone.

## Main risks

1. **Merging to `main` too early** takes the live home page down. Guard: the rule under Hosting.
2. **Two hero buttons may shrink the 3D part on phones**, because it is sized from the space around the text. Guard: owner sees
   pictures before it is kept.
3. **Safety.** A word check cannot catch everything. Every custom request is read by a person, and the exclusions are stated on the form.
4. **This repository is public**, and so is everything ever committed to it. No customer details, keys or unpublished business
   details go in it.
