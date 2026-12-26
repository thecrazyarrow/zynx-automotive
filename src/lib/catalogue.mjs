/* Reads every product folder and the lists in src/data, and runs the checks. Used by the build and by the pages. */
import fs from 'node:fs';
import path from 'node:path';
import { config, storeMode, showSamples } from '../config.mjs';
import { check } from './rules.mjs';

const at = (...p) => path.join(process.cwd(), 'src', ...p);
const json = file => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { throw new Error(`${path.relative(process.cwd(), file)} is not valid JSON: ${e.message}`); } };

export function load(mode = storeMode) {
  const dir = at('content', 'products');
  const folders = fs.readdirSync(dir, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name).sort();
  const entries = folders.map(folder => ({ folder, data: json(path.join(dir, folder, 'product.json')) }));
  const lists = { vehicles: json(at('data', 'vehicles.json')), categories: json(at('data', 'categories.json')), materials: json(at('data', 'materials.json')) };
  const result = check({ entries, ...lists, mode, whatsapp: config.whatsapp, fileExists: (folder, file) => fs.existsSync(path.join(dir, folder, file)) });
  return { ...lists, ...result, shown: result.products.filter(p => p.published && (showSamples || !p.sample)) };
}
