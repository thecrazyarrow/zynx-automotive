# ZYNX Automotive

Motorsport parts for everyone: 3D printed and custom manufactured, premium build, affordable price.

Built with [Astro](https://astro.build) into plain files. Needs Node 22.23.4 or newer.

```
npm install
npm run dev              work on it, with the sample products showing
npm test                 check the rules
npm run build            make the site in dist/ (stops if a product has a mistake)
npm run build:samples    the same, with the sample products included
```

- **Business details and store mode:** `src/config.mjs`
- **A product:** one folder in `src/content/products/` with a `product.json` and its photos
- **Vehicles, categories, materials:** `src/data/`
- **The look:** `public/assets/style.css` and `store.css`, described in `docs/THEME.md`
- **The plan and open questions:** `docs/PLAN.md`, `docs/NEEDED_FROM_OWNER.md`

Do not merge this version into `main` while GitHub Pages publishes that branch directly: the live site would disappear.
