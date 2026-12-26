/* Checks across the whole catalogue. Errors stop the build; warnings are printed. */
import { product as shape, MODES } from './schema.mjs';

/* Parts whose failure could cause a crash are not sold here. */
const UNSAFE = /\b(brakes?|braking|steering|suspension|fork|swing ?arm|wheels?|axles?|foot ?pegs?|foot ?rests?|seat ?belts?|harness|air ?bags?)\b/i;

export function check({ entries, vehicles, categories, materials, mode, whatsapp, fileExists = () => true }) {
  const errors = [], warnings = [], products = [], seen = new Set();
  if (!MODES.includes(mode)) errors.push(`storeMode is "${mode}". Use one of: ${MODES.join(', ')}.`);
  const selling = mode === 'enquiry' || mode === 'live';
  if (mode === 'live') errors.push('storeMode is "live", but online payment is not built yet. Use "enquiry".');
  if (whatsapp && !/^[1-9]\d{9,14}$/.test(whatsapp)) errors.push('The WhatsApp number must be digits only, starting with the country code.');
  if (!whatsapp) (selling ? errors : warnings).push('There is no WhatsApp number in src/config.mjs, so nobody can send an order or ask to be notified.');

  for (const { folder, data } of entries) {
    const no = text => errors.push(`${folder}: ${text}`), hmm = text => warnings.push(`${folder}: ${text}`);
    const read = shape.safeParse(data);
    if (!read.success) { read.error.issues.forEach(i => no(`${i.path.join('.') || 'file'}: ${i.message}`)); continue; }
    const p = read.data;
    products.push(p);

    if (p.slug !== folder) no(`the slug "${p.slug}" must be the same as its folder name.`);
    if (seen.has(p.slug)) no('another product already uses this slug.');
    seen.add(p.slug);

    const category = categories.find(c => c.slug === p.category);
    if (!category) no(`unknown category "${p.category}". Categories are in src/data/categories.json.`);
    else if (category.vehicleType !== p.vehicleType) no(`"${p.category}" is a ${category.vehicleType} category, but this is a ${p.vehicleType} part.`);

    for (const m of p.options.material) if (!materials.some(x => x.name === m)) no(`unknown material "${m}". Materials are in src/data/materials.json.`);
    for (const f of p.fits) {
      const v = vehicles.find(x => x.make === f.make && x.model === f.model);
      if (!v) no(`unknown vehicle "${f.make} ${f.model}". Vehicles are in src/data/vehicles.json.`);
      else if (v.type !== p.vehicleType) no(`${f.make} ${f.model} is a ${v.type}, but this is a ${p.vehicleType} part.`);
    }
    for (const i of p.images) if (!fileExists(folder, i.file)) no(`the photo "${i.file}" is not in the product's folder.`);
    if (UNSAFE.test(p.name) && !p.safetyNote) no('the name mentions a safety-critical part. Those are not sold here. If this part is something else, explain in safetyNote.');
    else if (UNSAFE.test(p.description) && !p.safetyNote) hmm('the description mentions a safety-critical part. Check that this one is safe to sell.');

    if (!p.published) continue;
    if (p.sample) { if (selling) no(`this is a sample product. Remove it or set "published": false before using the ${mode} mode.`); continue; }
    if (!p.fits.length && !p.universal) no('list what it fits, or set "universal": true.');
    const forSale = p.status === 'available' || p.status === 'made-to-order';
    if (selling && forSale && p.price === null) hmm('it is for sale but has no price, so it can only be asked about.');
    if (selling && p.fits.some(f => /tbc/i.test(f.years))) hmm('the fitment years still say TBC.');
    if (!p.images.length) hmm('it has no photos yet.');
  }
  return { errors, warnings, products };
}
