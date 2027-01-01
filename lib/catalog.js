// Square catalog -> Detail Lens price menu. Pure functions, no network here.
'use strict';

const LOCATION_ID = process.env.SQUARE_LOCATION_ID || 'LX06E1Q8R55V6';
const BOOKING_BASE = 'https://book.squareup.com/appointments/wh75rtw86875x0/location/LX06E1Q8R55V6';

const CAR_SIZES = ['Coupe', 'Sedan', 'Mini SUV/Crossover', 'Large SUV/Truck'];
const MOTO_SIZES = ['Standard / Sport', 'Touring / Bagger'];

// Curated customer-facing menu. Prices ALWAYS come from Square; this only says which
// Square items/variations map to which tab, and how each one can be acted on.
// mode: 'book' (Book this -> Square booking deep link), 'waitlist' (Join waitlist), 'quote' (quote request only)
const MENU = [
  // Full detail
  { key: 'full-silver', tab: 'full', item: 'Silver Full Detail', tier: 'silver', scope: 'full', mode: 'book', sizes: CAR_SIZES },
  { key: 'full-gold', tab: 'full', item: 'Gold Full Detail', tier: 'gold', scope: 'full', mode: 'book', sizes: CAR_SIZES, interiorPhotos: true },
  { key: 'full-platinum', tab: 'full', item: 'Platinum Full Detail', tier: 'platinum', scope: 'full', mode: 'book', sizes: CAR_SIZES, interiorPhotos: true },
  { key: 'moto-silver', tab: 'full', item: 'Silver Motorcycle Detail', tier: 'silver', scope: 'moto', mode: 'book', sizes: MOTO_SIZES, vehicle: 'moto' },
  { key: 'moto-gold', tab: 'full', item: 'Gold Motorcycle Detail', tier: 'gold', scope: 'moto', mode: 'book', sizes: MOTO_SIZES, vehicle: 'moto' },
  // Interior
  { key: 'int-silver', tab: 'interior', item: 'Silver Interior Detail', tier: 'silver', scope: 'interior', mode: 'book', sizes: CAR_SIZES },
  { key: 'int-gold', tab: 'interior', item: 'Gold Interior Detail', tier: 'gold', scope: 'interior', mode: 'book', sizes: CAR_SIZES, interiorPhotos: true },
  { key: 'int-platinum', tab: 'interior', item: 'Platinum Interior Detail', tier: 'platinum', scope: 'interior', mode: 'book', sizes: CAR_SIZES, interiorPhotos: true },
  // Exterior
  { key: 'ext-silver', tab: 'exterior', item: 'Silver Exterior Detail', tier: 'silver', scope: 'exterior', mode: 'book', sizes: CAR_SIZES },
  { key: 'ext-gold', tab: 'exterior', item: 'Gold Exterior Detail', tier: 'gold', scope: 'exterior', mode: 'book', sizes: CAR_SIZES },
  { key: 'ext-platinum', tab: 'exterior', item: 'Platinum Exterior Detail', tier: 'platinum', scope: 'exterior', mode: 'book', sizes: CAR_SIZES },
  // Ceramic (high ticket: Jay reviews)
  { key: 'cer-silver', tab: 'ceramic', item: 'Silver Ceramic Coating Package (5 Year Shield)', label: 'Silver Ceramic Coating (5 Year Shield)', tier: 'silver', scope: 'ceramic', mode: 'book', sizes: CAR_SIZES, jayReview: true },
  { key: 'cer-gold', tab: 'ceramic', item: 'Gold Ceramic Coating Package (10 Year Armor)', label: 'Gold Ceramic Coating (10 Year Armor)', tier: 'gold', scope: 'ceramic', mode: 'book', sizes: CAR_SIZES, jayReview: true },
  { key: 'cer-platinum', tab: 'ceramic', item: 'Platinum Ceramic Coating Package', tier: 'platinum', scope: 'ceramic', mode: 'book', sizes: CAR_SIZES, jayReview: true },
  { key: 'moto-ceramic', tab: 'ceramic', item: 'Platinum Motorcycle Ceramic', tier: 'platinum', scope: 'moto', mode: 'book', sizes: MOTO_SIZES, vehicle: 'moto', jayReview: true },
  // Paint correction (high ticket: Jay reviews, exactly 3 close-up defect photos)
  { key: 'pc-1step', tab: 'correction', item: 'Paint Correction', variation: '1-Step Correction - $450-$600', label: '1-Step Paint Correction', scope: 'correction', mode: 'book', flat: true, jayReview: true, defectPhotos: 3 },
  { key: 'pc-2step', tab: 'correction', item: 'Paint Correction', variation: '2-Step Correction - $800-$1,050', label: '2-Step Paint Correction', scope: 'correction', mode: 'book', flat: true, jayReview: true, defectPhotos: 3 },
  { key: 'pc-3step', tab: 'correction', item: 'Paint Correction', variationPrefix: '3-Step paint correction - ', label: '3-Step Paint Correction', scope: 'correction', mode: 'book', sizes: CAR_SIZES, jayReview: true, defectPhotos: 3 },
  { key: 'pc-2step-ceramic', tab: 'correction', item: 'Paint Correction', variation: '2-Step Add-On with Ceramic Coating', label: '2-Step Add-On with Ceramic Coating', scope: 'correction', mode: 'book', flat: true, jayReview: true, defectPhotos: 3 },
  // Window tint: waitlist only
  { key: 'tint-front', tab: 'tint', item: 'Window Tinting', variationPrefix: 'Two front doors - ', label: 'Two Front Doors', scope: 'tint', mode: 'waitlist', sizes: CAR_SIZES },
  { key: 'tint-windshield', tab: 'tint', item: 'Window Tinting', variationPrefix: 'Windshield ceramic tint - ', label: 'Windshield Ceramic Tint', scope: 'tint', mode: 'waitlist', sizes: CAR_SIZES },
  { key: 'tint-full', tab: 'tint', item: 'Window Tinting', variationPrefix: 'Full vehicle ceramic - ', label: 'Full Vehicle Ceramic Tint', scope: 'tint', mode: 'waitlist', sizes: CAR_SIZES },
  { key: 'tint-roof', tab: 'tint', item: 'Window Tinting', variationPrefix: 'Panoramic/sunroof - ', label: 'Panoramic / Sunroof', scope: 'tint', mode: 'waitlist', sizes: CAR_SIZES },
  // PPF: quote request only
  { key: 'ppf-partial', tab: 'ppf', item: 'Paint Protection Film (PPF)', variationPrefix: 'Partial Front - ', label: 'Partial Front PPF', scope: 'ppf', mode: 'quote', sizes: CAR_SIZES },
  { key: 'ppf-full', tab: 'ppf', item: 'Paint Protection Film (PPF)', variationPrefix: 'Full Front - ', label: 'Full Front PPF', scope: 'ppf', mode: 'quote', sizes: CAR_SIZES },
  { key: 'ppf-track', tab: 'ppf', item: 'Paint Protection Film (PPF)', variationPrefix: 'Track - ', label: 'Track PPF', scope: 'ppf', mode: 'quote', sizes: CAR_SIZES },
  { key: 'ppf-body', tab: 'ppf', item: 'Paint Protection Film (PPF)', variationPrefix: 'Full Body - ', label: 'Full Body PPF', scope: 'ppf', mode: 'quote', sizes: CAR_SIZES },
  { key: 'ppf-windshield', tab: 'ppf', item: 'Paint Protection Film (PPF)', variationPrefix: 'Windshield film - ', label: 'Windshield Film', scope: 'ppf', mode: 'quote', sizes: CAR_SIZES },
  // Other bookable Square categories
  { key: 'pcs', tab: 'more', item: 'PCS Ready Package', scope: 'pcs', mode: 'book', sizes: CAR_SIZES, interiorPhotos: true },
  { key: 'headlights', tab: 'more', item: 'Headlight Restoration', label: 'Headlight Restoration (per set)', scope: 'addon', mode: 'book', flat: true },
  { key: 'water', tab: 'more', item: 'Water Extraction', scope: 'interior', mode: 'book', flat: true, interiorPhotos: true },
  { key: 'moto-chrome', tab: 'more', item: 'Motorcycle Chrome & Metal Polish (add-on)', scope: 'moto', mode: 'book', flat: true, vehicle: 'moto' },
  { key: 'moto-degrease', tab: 'more', item: 'Motorcycle Engine Degrease (add-on)', scope: 'moto', mode: 'book', flat: true, vehicle: 'moto' },
  { key: 'moto-leather', tab: 'more', item: 'Motorcycle Leather Conditioning (add-on)', scope: 'moto', mode: 'book', flat: true, vehicle: 'moto' },
  { key: 'moto-soil', tab: 'more', item: 'Motorcycle Heavy Soil (add-on)', scope: 'moto', mode: 'book', flat: true, vehicle: 'moto' },
];

const TABS = [
  { id: 'full', label: 'Full detail' },
  { id: 'interior', label: 'Interior' },
  { id: 'exterior', label: 'Exterior' },
  { id: 'ceramic', label: 'Ceramic' },
  { id: 'correction', label: 'Paint correction' },
  { id: 'tint', label: 'Window tint' },
  { id: 'ppf', label: 'PPF' },
  { id: 'more', label: 'More' },
];

// Customer-facing inclusions. Taken from the Square item descriptions, with one owner rule applied:
// clay bar is presented as included in Gold and Platinum only, never Silver.
const INCLUDED = {
  'full-silver': ['Complete interior vacuum', 'Premium surface wipe-down', 'Gentle stain spot treatment', 'Streak-free windows and mirrors', 'pH-neutral hand wash', 'Wheels and tires detailed', '3-month wax protection'],
  'full-gold': ['Carpet and seat shampooing', 'Steam sanitization', 'Advanced stain extraction', 'Clay bar exterior treatment', '1-step paint correction polish', '3-month wax protection'],
  'full-platinum': ['Carpet and seat shampooing with advanced stain removal', 'Ozone sanitization and odor elimination', 'Leather conditioning', 'Fabric and carpet stain protection', 'Clay bar exterior treatment', '2-step paint correction polish'],
  'int-silver': ['Complete interior vacuum', 'Premium surface wipe-down', 'Gentle stain spot treatment', 'Streak-free windows and mirrors', 'Floor mats and trunk detailed'],
  'int-gold': ['Carpet and seat shampooing', 'Steam sanitization', 'Advanced stain extraction', 'Intensive double vacuuming'],
  'int-platinum': ['Carpet and seat shampooing with advanced stain removal', 'Ozone sanitization and odor elimination', 'Leather conditioning', 'Fabric and carpet stain protection'],
  'ext-silver': ['pH-neutral hand wash', 'Premium spot polish', 'Wheel well cleaning', 'Streak-free windows', '3-month wax protection'],
  'ext-gold': ['1-step paint correction polish', 'Clay bar exterior treatment', 'Wheel well, rim and tire detail', '3-month wax protection'],
  'ext-platinum': ['2-step paint correction polish', 'Clay bar exterior treatment', 'Hydrophobic glass coating', 'Wax or sealant protection'],
  'cer-silver': ['Premium exterior detail', '1-step polish', 'Premium 9H coating', '5 year warranty'],
  'cer-gold': ['Premium exterior detail', '1-step polish', 'Premium 10H coating', '10 year warranty'],
  'cer-platinum': ['3-step paint correction', 'Two layers of premium coating', 'Glass and wheel coating', 'Manufacturer warranty per System X terms'],
  'moto-silver': ['Foam pre-wash and hand wash', 'Bug and tar removal', 'Wheels, tires, glass and gauges', 'Spray sealant'],
  'moto-gold': ['Everything in Silver', 'Engine and drivetrain degrease', 'Chrome and metal polish', 'Leather cleaned and conditioned', 'Clay decon'],
  'moto-ceramic': ['Ceramic coating for motorcycles'],
};

function presentAtLocation(obj, loc = LOCATION_ID) {
  if (obj.present_at_all_locations === false) return (obj.present_at_location_ids || []).includes(loc);
  return !(obj.absent_at_location_ids || []).includes(loc);
}

function priceOf(variation) {
  const vd = variation.item_variation_data || {};
  if (variation.is_deleted) return null;
  if (vd.pricing_type !== 'FIXED_PRICING') return null;
  const amt = vd.price_money && vd.price_money.amount;
  if (typeof amt !== 'number' || amt <= 0) return null; // $0 or missing = no real price -> hide
  return amt;
}

function indexItems(objects) {
  const byName = new Map();
  for (const o of objects || []) {
    if (o.type !== 'ITEM' || o.is_deleted) continue;
    const it = o.item_data || {};
    if (it.is_archived) continue;
    if (!presentAtLocation(o)) continue;
    const name = (it.name || '').trim();
    // Prefer the item that is available for booking if duplicates exist.
    const prev = byName.get(name);
    const bookable = (it.variations || []).some(v => v.item_variation_data && v.item_variation_data.available_for_booking);
    if (!prev || (!prev.bookable && bookable)) byName.set(name, { id: o.id, name, variations: it.variations || [], bookable, description: it.description || '' });
  }
  return byName;
}

function buildMenu(objects, opts = {}) {
  const items = indexItems(objects);
  const services = [];
  for (const def of MENU) {
    const item = items.get(def.item);
    if (!item) continue;
    const prices = {};
    const variationIds = {};
    const vars = item.variations.filter(v => presentAtLocation(v));
    if (def.flat) {
      const v = def.variation ? vars.find(x => (x.item_variation_data.name || '').trim() === def.variation) : vars.find(x => priceOf(x) !== null);
      const p = v && priceOf(v);
      if (p === null || p === undefined) continue;
      prices['*'] = p; variationIds['*'] = v.id;
    } else if (def.variationPrefix) {
      for (const size of def.sizes) {
        const v = vars.find(x => (x.item_variation_data.name || '').trim() === def.variationPrefix + size);
        const p = v && priceOf(v);
        if (p !== null && p !== undefined) { prices[size] = p; variationIds[size] = v.id; }
      }
    } else {
      for (const size of def.sizes) {
        const v = vars.find(x => (x.item_variation_data.name || '').trim() === size);
        const p = v && priceOf(v);
        if (p !== null && p !== undefined) { prices[size] = p; variationIds[size] = v.id; }
      }
    }
    if (!Object.keys(prices).length) continue; // no Square price -> hide
    // Bookable check: 'book' services must be bookable in Square; otherwise hide the Book action.
    let mode = def.mode;
    if (mode === 'book' && !item.bookable) mode = 'quote';
    services.push({
      key: def.key,
      tab: def.tab,
      name: def.label || def.item,
      tier: def.tier || null,
      scope: def.scope,
      vehicle: def.vehicle || 'car',
      mode,
      flat: !!def.flat,
      prices,
      itemId: item.id,
      bookUrl: mode === 'book' ? BOOKING_BASE + '/services/' + item.id : null,
      included: INCLUDED[def.key] || [],
      clayBar: def.tier === 'gold' || def.tier === 'platinum' ? (def.scope !== 'interior') : false,
      interiorPhotos: !!def.interiorPhotos,
      defectPhotos: def.defectPhotos || 0,
      jayReview: !!def.jayReview,
    });
  }
  const tabs = TABS.filter(t => services.some(s => s.tab === t.id));
  return {
    source: opts.source || 'square',
    fetchedAt: opts.fetchedAt || new Date().toISOString(),
    currency: 'USD',
    sizes: { car: CAR_SIZES, moto: MOTO_SIZES },
    tabs,
    services,
    bookingHome: BOOKING_BASE + '/services',
  };
}

module.exports = { buildMenu, indexItems, presentAtLocation, priceOf, MENU, TABS, CAR_SIZES, MOTO_SIZES, BOOKING_BASE, LOCATION_ID, INCLUDED };
