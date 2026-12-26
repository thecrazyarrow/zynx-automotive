/* Takes the comparison screenshots. Needs Playwright; not part of the website.
     node tools/baseline.js <site address> <folder>
   Use docs/baseline for the originals and any other folder for a later check. */
const fs = require('fs');
const { chromium } = require('playwright');
const [, , SITE = 'http://localhost:8080', OUT = 'docs/baseline'] = process.argv;
const PAGES = { home: '/index.html', quote: '/quote.html' };
/* places on the home page to stop at: [name, selector, how far through it 0..1] */
const STOPS = [['hero-start', '.hero-run', 0], ['hero-end', '.hero-run', 1], ['why', '.why', 0],
  ['step-1', 'step', 0], ['step-2', 'step', 1], ['step-3', 'step', 2], ['step-4', 'step', 3], ['step-5', 'step', 4], ['step-6', 'step', 5],
  ['materials', '.materials', 0], ['machines', '.machines', 0], ['scale-1', '.scale', 0], ['scale-1000', '.scale', 1], ['story', '.story', 0], ['end', 'end', 1]];
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  /* one browser per width, so neither affects the other */
  await Promise.all([[390, 844], [1440, 900]].map(async ([width, height]) => {
    const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
    '--font-render-hinting=none', '--disable-lcd-text', '--disable-partial-raster', '--disable-font-subpixel-positioning'] });
    const page = await browser.newPage({ viewport: { width, height } });
    page.on('console', m => m.type() === 'error' && console.log(width, 'console error:', m.text()));
    page.on('pageerror', e => console.log(width, 'page error:', e.message));
    page.on('requestfailed', r => console.log(width, 'failed:', r.url()));
    /* wait until two pictures in a row are the same, then save it */
    const shot = async (name, fullPage) => {
      let last = null;
      for (let i = 0; i < 12; i++) {
        const now = await page.screenshot({ type: 'jpeg', quality: 82, fullPage });
        if (last && now.equals(last)) return fs.writeFileSync(`${OUT}/${name}-${width}.jpg`, now);
        last = now;
        await page.waitForTimeout(350);
      }
      console.log(width, name, 'never settled');
    };
    await page.goto(SITE + PAGES.home, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready.then(() => 0));
    await page.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
    for (const [name, sel, part] of STOPS) {
      await page.evaluate(([sel, part]) => {
        if (sel === 'end') return scrollTo(0, 1e7);
        const bar = document.querySelector('.bar').offsetHeight;
        if (sel === 'step') {
          const r = document.querySelectorAll('.steps li')[part].getBoundingClientRect();
          const line = matchMedia('(max-width: 900px) and (orientation: portrait)').matches ? 0.77 : 0.5;
          return scrollTo(0, r.top + scrollY + Math.min(r.height, innerHeight * 0.4) / 2 - innerHeight * line);
        }
        const e = document.querySelector(sel), top = e.getBoundingClientRect().top + scrollY;
        scrollTo(0, part ? top + part * (e.offsetHeight - innerHeight) : top - (sel === '.scale' ? 0 : bar));
      }, [sel, part]);
      await page.waitForTimeout(500);
      await shot('home-' + name);
    }
    await page.goto(SITE + PAGES.quote, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready.then(() => 0));
    await shot('quote-top');
    await page.addStyleTag({ content: '.bar{position:relative!important}' });
    await shot('quote-full', true);
    await browser.close();
  }));
})();
