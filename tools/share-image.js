/* Makes public/assets/share.jpg, the picture shown when someone shares a link. Needs Playwright and the built site running.
     node tools/serve.js 8091      then      node tools/share-image.js http://localhost:8091 */
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.goto(process.argv[2] || 'http://localhost:8091', { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: `html{scroll-behavior:auto!important} .bar-nav,.scroll-cue,.hero-product,.hero .lead{display:none!important}
    :root{--bar:0px!important} .bar{position:fixed;top:0;left:0;right:0;border:0;background:none;backdrop-filter:none;height:130px} .logo{height:84px} .hero h1{font-size:100px!important}` });
  await page.evaluate(() => { const r = document.querySelector('.hero-run'); scrollTo(0, (r.offsetHeight - innerHeight) * 0.44); });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: 'public/assets/share.jpg', type: 'jpeg', quality: 86 });
  await browser.close();
})();
