/* Links to a file in public/assets, stamped with a code made from its contents,
   so phones never show a new page with an old, saved copy of the styles, icon or share picture. */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
export const asset = file => `/assets/${file}?v=${createHash('sha256').update(fs.readFileSync(path.join(process.cwd(), 'public', 'assets', file))).digest('hex').slice(0, 8)}`;
