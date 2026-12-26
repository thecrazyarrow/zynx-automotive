import { defineConfig } from 'astro/config';
import guard from './src/lib/guard.mjs';

export default defineConfig({
  site: 'https://zynx.thecrazyarrow.com',
  build: { format: 'file' },      // shop.html, so /shop opens directly and /quote.html keeps its address
  integrations: [guard()],         // checks the products before every build
  compressHTML: false             // the default removes the spaces between words in inline tags
});
