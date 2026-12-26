import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://zynx.thecrazyarrow.com',
  build: { format: 'file' },      // shop.html, so /shop opens directly and /quote.html keeps its address
  compressHTML: false             // the default removes the spaces between words in inline tags
});
