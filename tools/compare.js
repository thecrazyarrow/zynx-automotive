/* Compares two folders of screenshots and reports what moved. Needs Playwright.
     node tools/compare.js docs/baseline <other folder>
   Text edges are smoothed slightly differently each time a browser starts, so a pixel counts as changed only when
   nothing within one pixel of it, in the other picture, has nearly the same colour (24 of 255). tools/layout.js is the exact check. */
const fs = require('fs');
const { chromium } = require('playwright');
const [, , A, B] = process.argv;
(async () => {
  const browser = await chromium.launch();
  const names = fs.readdirSync(A).filter(n => n.endsWith('.jpg'));
  let bad = 0, soft = 0;
  const work = async () => {
    const page = await browser.newPage();
    for (let n; (n = names.shift());) {
      if (!fs.existsSync(`${B}/${n}`)) { console.log('MISSING', n); bad++; continue; }
      const [a, b] = [A, B].map(d => fs.readFileSync(`${d}/${n}`));
      if (a.equals(b)) continue;
      const r = await page.evaluate(async pics => {
        const [p, q] = await Promise.all(pics.map(async s => {
          const i = new Image(); i.src = 'data:image/jpeg;base64,' + s; await i.decode();
          const c = document.createElement('canvas'); c.width = i.width; c.height = i.height;
          const x = c.getContext('2d'); x.drawImage(i, 0, 0);
          return { w: i.width, h: i.height, d: x.getImageData(0, 0, i.width, i.height).data };
        }));
        if (p.w !== q.w || p.h !== q.h) return { size: `${p.w}x${p.h} -> ${q.w}x${q.h}` };
        const off = (a, b, i, j) => Math.max(Math.abs(a[i] - b[j]), Math.abs(a[i + 1] - b[j + 1]), Math.abs(a[i + 2] - b[j + 2]));
        const alone = (a, b, i) => {
          const x = (i / 4) % a.w, y = (i / 4 / a.w) | 0;
          for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++)
            if (x + dx >= 0 && x + dx < a.w && y + dy >= 0 && y + dy < a.h && off(a.d, b.d, i, ((y + dy) * a.w + x + dx) * 4) <= 24) return false;
          return true;
        };
        let count = 0, max = 0, x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0;
        for (let i = 0; i < p.d.length; i += 4) {
          const m = off(p.d, q.d, i, i);
          if (m > max) max = m;
          if (m > 24 && (alone(p, q, i) || alone(q, p, i))) { count++; const k = i / 4, x = k % p.w, y = (k / p.w) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        }
        return { percent: +(100 * count / (p.w * p.h)).toFixed(3), max, box: count ? [x0, y0, x1, y1] : null };
      }, [a, b].map(x => x.toString('base64')));
      if (r.size || r.box) { bad++; console.log('CHANGED', n, JSON.stringify(r)); } else soft++;
    }
  };
  await Promise.all([work(), work(), work()]);
  console.log(bad ? `${bad} changed` : `nothing moved (${soft} differ only in text smoothing)`);
  await browser.close();
})();
