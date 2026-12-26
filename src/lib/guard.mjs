/* Runs the catalogue checks before every build. Any error stops the build, so a broken shop never goes live.
   While working locally (npm run dev) problems are only printed. */
import { load } from './catalogue.mjs';
import { storeMode } from '../config.mjs';

export default function guard() {
  const run = (logger, strict) => {
    const { errors, warnings, products, shown } = load();
    warnings.forEach(w => logger.warn(w));
    if (errors.length && strict) throw new Error(`The shop has ${errors.length} problem${errors.length > 1 ? 's' : ''} to fix first:\n  - ${errors.join('\n  - ')}`);
    errors.forEach(e => logger.error(e));
    logger.info(`store mode "${storeMode}": ${products.length} products on file, ${shown.length} shown`);
  };
  return { name: 'zynx-shop-checks', hooks: {
    'astro:build:start': ({ logger }) => run(logger, true),
    'astro:server:setup': ({ logger }) => run(logger, false)
  } };
}
