import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { check } from '../src/lib/rules.mjs';
import { shopperSees, rupees } from '../src/lib/shopper.mjs';
import { messageLink } from '../src/lib/contact.mjs';
import { load } from '../src/lib/catalogue.mjs';

const lists = {
  vehicles: [{ type: 'motorcycle', make: 'Royal Enfield', model: 'Hunter 350' }],
  categories: [{ slug: 'mounts', vehicleType: 'motorcycle' }, { slug: 'gauge-pods', vehicleType: 'car' }],
  materials: [{ name: 'ABS' }]
};
const good = { slug: 'a', name: 'Phone mount', vehicleType: 'motorcycle', category: 'mounts', fits: [{ make: 'Royal Enfield', model: 'Hunter 350', years: '2022 on' }], price: 500, status: 'available', useType: 'road',
  options: { colour: ['Black'], material: ['ABS'] }, weightGrams: null, leadTimeDays: null, images: [], description: '', inTheBox: [], toolsNeeded: [], installSteps: [], featured: false, sample: false };
const run = (change = {}, more = {}) => check({ entries: [{ folder: 'a', data: { ...good, ...change } }], ...lists, mode: 'coming-soon', whatsapp: '918000000000', ...more });
const stops = (change, words, more) => { const { errors } = run(change, more); assert.ok(errors.some(e => words.test(e)), `expected ${words}, got ${JSON.stringify(errors)}`); };

test('a correct product passes', () => assert.deepEqual(run().errors, []));

test('what a shopper sees, in all 12 cases', () => {
  const N = ['notify', null], W = ['cart', 'whatsapp'], O = ['cart', 'online'];
  const table = { 'coming-soon': [N, N, N], available: [N, W, O], 'made-to-order': [N, W, O], 'sold-out': [N, N, N] };
  for (const [status, row] of Object.entries(table)) ['coming-soon', 'enquiry', 'live'].forEach((mode, i) => {
    const s = shopperSees(mode, { status, price: 500 });
    assert.deepEqual([s.action, s.checkout], row[i], `${mode} + ${status}`);
  });
  assert.equal(shopperSees('coming-soon', { status: 'sold-out' }).label, 'Sold out');
});
test('no price: never goes in the cart', () => assert.equal(shopperSees('enquiry', { status: 'available', price: null }).action, 'ask'));
test('an unknown mode never sells', () => assert.equal(shopperSees('oops', { status: 'available', price: 5 }).action, 'notify'));

test('samples stop the build once the shop is selling', () => {
  assert.deepEqual(run({ sample: true }).errors, []);
  stops({ sample: true }, /sample product/, { mode: 'enquiry' });
  stops({ sample: true }, /sample product/, { mode: 'live' });
  assert.deepEqual(run({ sample: true, published: false }, { mode: 'enquiry' }).errors, []);
});
test('mistakes in a product stop the build', () => {
  stops({ price: '500' }, /price/);
  stops({ price: -5 }, /price/);
  stops({ colour: 'Black' }, /colour/);
  stops({ status: 'soon' }, /status/);
  stops({ slug: 'b' }, /folder name/);
  stops({ category: 'nope' }, /unknown category/);
  stops({ category: 'gauge-pods' }, /car category/);
  stops({ fits: [{ make: 'Hero', model: 'Hunter', years: '2020' }] }, /unknown vehicle/);
  stops({ fits: [] }, /what it fits/);
  stops({ options: { colour: [], material: ['Gold'] } }, /unknown material/);
  stops({ images: [{ file: 'x.jpg', alt: 'x' }] }, /photo/, { fileExists: () => false });
  stops({}, /already uses/, { entries: [{ folder: 'a', data: good }, { folder: 'a', data: good }] });
});
test('safety-critical parts stop the build', () => {
  for (const name of ['Brake lever', 'Footpeg set', 'Rear axle spacer', 'Seat belt clip', 'Airbag cover']) stops({ name }, /safety-critical/);
  for (const name of ['Phone mount', 'Breakout box', 'Pegboard hook']) assert.deepEqual(run({ name }).errors, [], name);
  assert.deepEqual(run({ name: 'Wheel stand sign', safetyNote: 'A garage sign, not fitted to a vehicle.' }).errors, []);
});
test('the store settings are checked', () => {
  stops({}, /storeMode/, { mode: 'open' });
  stops({}, /online payment is not built/, { mode: 'live' });
  stops({}, /no WhatsApp number/, { mode: 'enquiry', whatsapp: '' });
  stops({}, /digits only/, { whatsapp: '+91 80000 00000' });
});
test('prices use Indian grouping', () => { assert.equal(rupees(149900), '₹1,49,900'); assert.equal(rupees(null), 'Price coming soon'); });
test('message links', () => {
  assert.equal(messageLink({ whatsapp: '918000000000' }, 'a & b\n₹5').href, 'https://wa.me/918000000000?text=a%20%26%20b%0A%E2%82%B95');
  assert.equal(messageLink({ email: 'a@example.com' }, 'x').by, 'email');
  assert.equal(messageLink({}, 'x'), null);
});
test('the products on file are valid, and samples stay hidden unless asked for', () => {
  const c = load('coming-soon');
  assert.deepEqual(c.errors, []);
  assert.ok(c.shown.every(p => !p.sample));
});
test('a real build refuses samples in enquiry mode', () => {
  const astro = mode => { try { execFileSync('npx', ['astro', 'build', '--outDir', 'node_modules/.test-build'], { env: { ...process.env, STORE_MODE: mode, ASTRO_TELEMETRY_DISABLED: '1' }, stdio: 'pipe' }); return ''; } catch (e) { return String(e.stdout) + e.stderr; } };
  assert.equal(astro('coming-soon'), '');
  const published = load('enquiry').products.some(p => p.sample && p.published);
  if (published) assert.match(astro('enquiry'), /sample product/);
});

test('the colours match everywhere they are written twice', () => {
  const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  const css = read('public/assets/style.css'), part = read('public/assets/part.js');
  const hex = name => { const h = css.match(new RegExp('--' + name + ': #([0-9a-f]+);'))[1]; return h.length === 3 ? [...h].map(c => c + c).join('') : h; };
  const rgb = name => hex(name).match(/../g).map(x => parseInt(x, 16));
  for (const [name, inPart] of [['text', 'WHITE'], ['accent', 'AQUA'], ['draw', 'MARINE']]) {
    const shader = part.match(new RegExp(inPart + '=vec3\\(([^)]+)\\)'))[1].split(',').map(Number);
    rgb(name).forEach((v, i) => assert.ok(Math.abs(v / 255 - shader[i]) < 0.002, `--${name} and ${inPart} in part.js`));
  }
  for (const name of ['accent', 'draw']) assert.equal(css.match(new RegExp('--' + name + '-rgb: ([^;]+);'))[1], rgb(name).join(', '), `--${name}-rgb`);
  assert.match(read('src/layouts/Base.astro'), new RegExp('name="theme-color" content="#' + hex('bg') + '"'));
  assert.match(read('public/assets/favicon.svg'), new RegExp('fill="#' + hex('accent') + '"'));
});
