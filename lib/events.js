// Anonymous funnel tracking. Stores event name + coarse, non-identifying fields only.
'use strict';
const fs = require('fs');
const path = require('path');

const ALLOWED = new Set(['opened', 'vehicle_selected', 'condition_answered', 'price_shown', 'tab_switched', 'book_clicked', 'photos_started', 'waitlist_clicked', 'quote_requested']);
const EVENTS_PATH = process.env.EVENTS_PATH || path.join(__dirname, '..', 'data', 'events.jsonl');
const SAFE = /^[a-z0-9_\-\/ ]{0,40}$/i;

function clean(v) { return typeof v === 'string' && SAFE.test(v) ? v : undefined; }

function record(body = {}) {
  const event = clean(body.event);
  if (!event || !ALLOWED.has(event)) return { ok: false, error: 'unknown event' };
  const row = { t: new Date().toISOString(), event };
  for (const k of ['vehicle', 'size', 'tab', 'service', 'tier', 'sid']) {
    const v = clean(body[k]);
    if (v !== undefined) row[k] = v;
  }
  fs.mkdirSync(path.dirname(EVENTS_PATH), { recursive: true });
  fs.appendFileSync(EVENTS_PATH, JSON.stringify(row) + '\n');
  return { ok: true };
}

function readAll() {
  try {
    return fs.readFileSync(EVENTS_PATH, 'utf8').split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  } catch { return []; }
}

const FUNNEL = ['opened', 'vehicle_selected', 'condition_answered', 'price_shown', 'book_clicked'];

function stats() {
  const rows = readAll();
  const counts = {};
  const sessions = {};
  for (const r of rows) {
    counts[r.event] = (counts[r.event] || 0) + 1;
    if (r.sid) { sessions[r.event] = sessions[r.event] || new Set(); sessions[r.event].add(r.sid); }
  }
  const uniqueSessions = {};
  for (const [k, s] of Object.entries(sessions)) uniqueSessions[k] = s.size;
  const byService = {};
  for (const r of rows) if (r.event === 'book_clicked' && r.service) byService[r.service] = (byService[r.service] || 0) + 1;
  return { total: rows.length, counts, uniqueSessions, funnel: FUNNEL.map(e => ({ event: e, sessions: uniqueSessions[e] || 0 })), bookClicksByService: byService, first: rows[0]?.t || null, last: rows[rows.length - 1]?.t || null };
}

module.exports = { record, stats, ALLOWED, EVENTS_PATH };
