'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { buildMenu, INCLUDED } = require('../lib/catalog');

const snap = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'square-snapshot.json'), 'utf8'));
const menu = buildMenu(snap.objects, { source: 'square', fetchedAt: snap.fetchedAt });
const byKey = Object.fromEntries(menu.services.map(s => [s.key, s]));

test('full detail prices map to Square variations by size', () => {
  assert.deepEqual(byKey['full-silver'].prices, { 'Coupe': 27500, 'Sedan': 30000, 'Mini SUV/Crossover': 35000, 'Large SUV/Truck': 42500 });
  assert.equal(byKey['full-gold'].prices['Mini SUV/Crossover'], 62500);
  assert.equal(byKey['full-platinum'].prices['Large SUV/Truck'], 105000);
});

test('ceramic prices map (Silver Ceramic Coupe = $1,400, same as v1)', () => {
  assert.equal(byKey['cer-silver'].prices['Coupe'], 140000);
  assert.equal(byKey['cer-gold'].prices['Sedan'], 195000);
});

test('paint correction maps flat and size-specific variations', () => {
  assert.equal(byKey['pc-1step'].prices['*'], 45000);
  assert.equal(byKey['pc-2step'].prices['*'], 80000);
  assert.equal(byKey['pc-3step'].prices['Large SUV/Truck'], 250000);
  assert.equal(byKey['pc-3step'].defectPhotos, 3);
});

test('sizes are the Square variation names; no default is chosen server-side', () => {
  assert.deepEqual(menu.sizes.car, ['Coupe', 'Sedan', 'Mini SUV/Crossover', 'Large SUV/Truck']);
});

test('window tint is waitlist only, PPF is quote only, neither has a booking link', () => {
  for (const s of menu.services.filter(s => s.tab === 'tint')) { assert.equal(s.mode, 'waitlist'); assert.equal(s.bookUrl, null); }
  for (const s of menu.services.filter(s => s.tab === 'ppf')) { assert.equal(s.mode, 'quote'); assert.equal(s.bookUrl, null); }
});

test('book links point at the exact Square service item', () => {
  assert.equal(byKey['full-silver'].bookUrl, 'https://book.squareup.com/appointments/wh75rtw86875x0/location/LX06E1Q8R55V6/services/LTYGM7CVQEHCZYGXATX2DAAO');
  for (const s of menu.services.filter(s => s.mode === 'book')) assert.match(s.bookUrl, /\/services\/[A-Z0-9]{20,32}$/);
});

test('a size/package without a Square price is hidden', () => {
  const objs = JSON.parse(JSON.stringify(snap.objects));
  const silver = objs.find(o => o.type === 'ITEM' && o.item_data.name === 'Silver Full Detail');
  const sedan = silver.item_data.variations.find(v => v.item_variation_data.name === 'Sedan');
  sedan.item_variation_data.pricing_type = 'VARIABLE_PRICING'; delete sedan.item_variation_data.price_money;
  const coupe = silver.item_data.variations.find(v => v.item_variation_data.name === 'Coupe');
  coupe.item_variation_data.price_money.amount = 0;
  const m = buildMenu(objs);
  const s = m.services.find(x => x.key === 'full-silver');
  assert.equal(s.prices['Sedan'], undefined);
  assert.equal(s.prices['Coupe'], undefined);
  assert.equal(s.prices['Mini SUV/Crossover'], 35000);
  const m2 = buildMenu(objs.filter(o => !(o.type === 'ITEM' && o.item_data.name === 'Gold Full Detail')));
  assert.equal(m2.services.find(x => x.key === 'full-gold'), undefined);
});

test('zero-price items (e.g. Aircraft Detailing $0) never appear', () => {
  assert.ok(!menu.services.some(s => Object.values(s.prices).some(p => !p)));
  assert.ok(!menu.services.some(s => /aircraft/i.test(s.name)));
});

test('clay bar is listed for Gold/Platinum exterior-inclusive packages, never Silver', () => {
  for (const [k, list] of Object.entries(INCLUDED)) {
    const hasClay = list.some(x => /clay/i.test(x));
    if (k.endsWith('silver')) assert.equal(hasClay, false, k);
  }
  assert.ok(INCLUDED['full-gold'].some(x => /clay/i.test(x)));
  assert.ok(INCLUDED['full-platinum'].some(x => /clay/i.test(x)));
});

test('interior photo requirement on Gold Interior and above', () => {
  assert.equal(byKey['int-gold'].interiorPhotos, true);
  assert.equal(byKey['int-platinum'].interiorPhotos, true);
  assert.equal(byKey['full-gold'].interiorPhotos, true);
  assert.equal(byKey['int-silver'].interiorPhotos, false);
});

test('menu never contains secrets or internal items', () => {
  const txt = JSON.stringify(menu);
  assert.ok(!/SRVUZ OS|Shine Club|573-9736|289-1386|partner/i.test(txt));
});
