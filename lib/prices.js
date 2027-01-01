// Server-side Square price cache. The Square token never leaves the server.
'use strict';
const fs = require('fs');
const path = require('path');
const { buildMenu } = require('./catalog');

const SQUARE_BASE = process.env.SQUARE_BASE_URL || 'https://connect.squareup.com';
const SQUARE_VERSION = process.env.SQUARE_VERSION || '2025-01-23';
const REFRESH_MS = Number(process.env.PRICE_REFRESH_MS || 60 * 60 * 1000);
const SNAPSHOT_PATH = process.env.SNAPSHOT_PATH || path.join(__dirname, '..', 'data', 'square-snapshot.json');
const CACHE_PATH = process.env.CACHE_PATH || path.join(__dirname, '..', 'data', 'runtime-cache.json');

const state = { menu: null, lastAttempt: null, lastSuccess: null, lastError: null, timer: null };

function readJson(p) { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; } }

async function fetchSquareObjects(fetchImpl = fetch) {
  const token = process.env.SQUARE_ACCESS_TOKEN;
  if (!token) throw new Error('SQUARE_ACCESS_TOKEN not set');
  const objects = [];
  let cursor = null;
  for (let i = 0; i < 20; i++) {
    const url = new URL('/v2/catalog/list', SQUARE_BASE);
    url.searchParams.set('types', 'ITEM,CATEGORY');
    if (cursor) url.searchParams.set('cursor', cursor);
    const res = await fetchImpl(url, { headers: { Authorization: 'Bearer ' + token, 'Square-Version': SQUARE_VERSION, Accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error('Square HTTP ' + res.status);
    const body = await res.json();
    objects.push(...(body.objects || []));
    cursor = body.cursor;
    if (!cursor) break;
  }
  if (!objects.length) throw new Error('Square returned no catalog objects');
  return objects;
}

// Keep only what the menu needs in the on-disk cache (no tokens, no customer data).
function slim(objects) {
  return objects.filter(o => o.type === 'ITEM').map(o => ({
    type: 'ITEM', id: o.id, is_deleted: o.is_deleted,
    present_at_all_locations: o.present_at_all_locations, present_at_location_ids: o.present_at_location_ids, absent_at_location_ids: o.absent_at_location_ids,
    item_data: {
      name: o.item_data.name, is_archived: o.item_data.is_archived,
      variations: (o.item_data.variations || []).map(v => ({
        id: v.id, is_deleted: v.is_deleted, present_at_all_locations: v.present_at_all_locations, present_at_location_ids: v.present_at_location_ids, absent_at_location_ids: v.absent_at_location_ids,
        item_variation_data: { name: v.item_variation_data.name, pricing_type: v.item_variation_data.pricing_type, price_money: v.item_variation_data.price_money, available_for_booking: v.item_variation_data.available_for_booking },
      })),
    },
  }));
}

function useFallback() {
  // Prefer the last good live pull saved on disk, then the committed snapshot.
  if (state.menu && state.menu.source === 'square') return; // keep last good live menu
  const fb = readJson(CACHE_PATH) || readJson(SNAPSHOT_PATH);
  if (fb) state.menu = buildMenu(fb.objects, { source: 'snapshot', fetchedAt: fb.fetchedAt });
}

async function refresh(fetchImpl = fetch) {
  state.lastAttempt = new Date().toISOString();
  try {
    const objects = await fetchSquareObjects(fetchImpl);
    const fetchedAt = new Date().toISOString();
    const menu = buildMenu(objects, { source: 'square', fetchedAt });
    if (!menu.services.length) throw new Error('Square catalog mapped to zero services');
    state.menu = menu; state.lastSuccess = fetchedAt; state.lastError = null;
    try { fs.mkdirSync(path.dirname(CACHE_PATH), { recursive: true }); fs.writeFileSync(CACHE_PATH, JSON.stringify({ fetchedAt, objects: slim(objects) })); } catch {}
    return true;
  } catch (err) {
    state.lastError = String((err && err.message) || err);
    useFallback();
    return false;
  }
}

function start() {
  useFallback(); // seed so the first request never waits
  refresh();
  state.timer = setInterval(() => refresh(), REFRESH_MS);
  if (state.timer.unref) state.timer.unref();
}

function getMenu() {
  if (!state.menu) return { source: 'unavailable', fetchedAt: null, sizes: { car: [], moto: [] }, tabs: [], services: [], bookingHome: null, priceQualifier: 'starting at', stale: true };
  const m = state.menu;
  return { ...m, priceQualifier: m.source === 'square' ? 'Square price' : 'starting at', stale: m.source !== 'square' };
}

function status() {
  return { source: state.menu ? state.menu.source : 'unavailable', lastAttempt: state.lastAttempt, lastSuccess: state.lastSuccess, lastError: state.lastError, refreshMinutes: REFRESH_MS / 60000, services: state.menu ? state.menu.services.length : 0 };
}

module.exports = { start, refresh, getMenu, status, fetchSquareObjects, slim, SNAPSHOT_PATH };
