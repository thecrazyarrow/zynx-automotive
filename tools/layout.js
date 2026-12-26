/* Records the exact position, size and style of every element, at six screen sizes. Needs Playwright.
     node tools/layout.js <site address> <file.json>                record
     node tools/layout.js <site address> <file.json> --check        compare with a recording
     add --main to compare only the page's own content, leaving out the shared header and footer
   Letter widths wobble by about 0.02px each time a browser starts, so positions and sizes may differ by up to a tenth of a pixel.
   Everything else must be identical. */
const fs = require('fs');
const { chromium } = require('playwright');
const [, , SITE = 'http://localhost:8080', FILE = 'docs/baseline/layout.json', MODE] = process.argv;
const SIZES = [[320, 568], [360, 740], [390, 844], [768, 1024], [844, 390], [1440, 900]];
const PAGES = ['/index.html', '/quote.html'];
const read = () => [...document.body.querySelectorAll('*')].filter(e => !/^(SCRIPT|STYLE)$/.test(e.tagName)).map(e => {
  const r = e.getBoundingClientRect(), c = getComputedStyle(e), n = v => Math.round(v * 100) / 100;
  return [e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.getAttribute('class') ? '.' + e.getAttribute('class').trim().replace(/\s+/g, '.') : ''),
    n(r.x + scrollX), n(r.y + scrollY), n(r.width), n(r.height), c.color, c.backgroundColor, c.fontFamily.split(',')[0], c.fontSize, c.fontWeight, c.letterSpacing,
    c.lineHeight, c.padding, c.margin, c.borderWidth, c.borderColor, c.borderRadius, c.opacity, c.display, c.fill, c.stroke].join(' | ');
});
const content = lines => process.argv.includes('--main') ? lines.slice(lines.findIndex(l => /^main[# .|]/.test(l)) + 1, lines.findIndex(l => l.startsWith('footer.foot'))) : lines;
const same = (a, b) => {
  if (a === b) return true;
  const x = a.split(' | '), y = b.split(' | ');
  return x.length === y.length && x.every((v, i) => v === y[i] || (i > 0 && i < 5 && Math.abs(v - y[i]) <= 0.1));
};
(async () => {
  const jobs = SIZES.flatMap(s => PAGES.map(p => [s, p])), out = {};
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const work = async () => {
    for (let j; (j = jobs.shift());) {
      const [[width, height], path] = j, page = await browser.newPage({ viewport: { width, height } });
      await page.goto(SITE + path, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready.then(() => 0));
      let last = '';
      for (let i = 0; i < 20; i++) {                      // wait until nothing moves any more
        const now = await page.evaluate(read), s = JSON.stringify(now);
        if (s === last) { out[`${width}x${height} ${path}`] = now; break; }
        last = s; await page.waitForTimeout(400);
      }
      await page.close();
    }
  };
  await Promise.all([work(), work(), work()]);
  await browser.close();
  const keys = SIZES.flatMap(s => PAGES.map(p => `${s[0]}x${s[1]} ${p}`));
  const missing = keys.filter(k => !out[k]);
  if (missing.length) { console.log('never settled:', missing.join(', ')); process.exit(1); }
  if (MODE !== '--check') { fs.writeFileSync(FILE, JSON.stringify(Object.fromEntries(keys.map(k => [k, out[k]])), null, 0)); return console.log('recorded', keys.map(k => out[k].length).reduce((a, b) => a + b), 'elements'); }
  const old = JSON.parse(fs.readFileSync(FILE)); let bad = 0, n = 0;
  for (const k of keys) {
    old[k] = content(old[k]); out[k] = content(out[k]);
    n += old[k].length;
    if (old[k].length !== out[k].length) { bad++; console.log(k, 'has', out[k].length, 'elements, was', old[k].length); continue; }
    old[k].forEach((line, i) => { if (!same(line, out[k][i]) && ++bad <= 12) console.log(k, '\n  was', line, '\n  now', out[k][i]); });
  }
  console.log(bad ? `${bad} differences` : `${n} elements checked, none moved or changed style`);
  process.exit(bad ? 1 : 0);
})();
