/* Serves the built site the way the host will: /shop opens shop.html, unknown addresses open 404.html.
     node tools/serve.js [port] [folder] */
const http = require('http'), fs = require('fs'), path = require('path');
const [, , PORT = 8091, DIR = 'dist'] = process.argv, ROOT = path.resolve(DIR);
const TYPES = { html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', svg: 'image/svg+xml', json: 'application/json', xml: 'application/xml', txt: 'text/plain', webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png' };
http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  const file = p.startsWith(ROOT) && [p, p + '.html', path.join(p, 'index.html')].find(f => fs.existsSync(f) && fs.statSync(f).isFile());
  const send = (code, f) => { res.writeHead(code, { 'content-type': TYPES[f.split('.').pop()] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); };
  if (file) return send(200, file);
  const lost = path.join(ROOT, '404.html');
  if (fs.existsSync(lost)) return send(404, lost);
  res.writeHead(404); res.end('Not found');
}).listen(PORT, () => console.log(`http://localhost:${PORT}`));
