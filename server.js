'use strict';
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const prices = require('./lib/prices');
const events = require('./lib/events');
const { recommend } = require('./lib/recommend');

const app = express();
const PORT = process.env.PORT || 10000;
const PHOTO_UPLOAD_ENABLED = String(process.env.PHOTO_UPLOAD_ENABLED || 'false').toLowerCase() === 'true';

app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});
app.use(express.json({ limit: '16kb' }));

app.get('/robots.txt', (req, res) => res.type('text/plain').send('User-agent: *\nDisallow: /\n'));
app.get('/healthz', (req, res) => res.json({ ok: true, staging: true, prices: prices.status() }));

app.get('/api/menu', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({ ...prices.getMenu(), staging: true, photoUploadEnabled: PHOTO_UPLOAD_ENABLED });
});

app.post('/api/recommend', (req, res) => res.json(recommend(req.body || {})));

// simple in-memory rate limit for event posts
const hits = new Map();
app.post('/api/events', (req, res) => {
  const ip = req.ip || 'x';
  const now = Date.now();
  const h = hits.get(ip) || [];
  const recent = h.filter(t => now - t < 60000);
  if (recent.length > 120) return res.status(429).json({ ok: false });
  recent.push(now); hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  try { const r = events.record(req.body || {}); res.status(r.ok ? 202 : 400).json(r); }
  catch { res.status(500).json({ ok: false }); }
});

// Photo endpoint: disabled stub in staging. Photos stay in the browser.
app.post('/api/photos', (req, res) => {
  if (!PHOTO_UPLOAD_ENABLED) return res.status(503).json({ ok: false, enabled: false, message: 'Photo upload is disabled in staging. Photos stay on your device.' });
  return res.status(501).json({ ok: false, enabled: true, message: 'Photo intake is not implemented yet.' });
});

function safeEqual(a, b) {
  const A = Buffer.from(String(a)); const B = Buffer.from(String(b));
  return A.length === B.length && crypto.timingSafeEqual(A, B);
}
function adminAuth(req, res, next) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return res.status(503).send('Admin stats not configured.');
  const hdr = req.headers.authorization || '';
  if (hdr.startsWith('Basic ')) {
    const [user, pass] = Buffer.from(hdr.slice(6), 'base64').toString('utf8').split(/:(.*)/s);
    if (safeEqual(pass || '', expected)) return next();
  }
  res.setHeader('WWW-Authenticate', 'Basic realm="Detail Lens stats"');
  return res.status(401).send('Authentication required.');
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
app.get('/admin/stats', adminAuth, (req, res) => {
  const s = events.stats();
  const p = prices.status();
  const rows = Object.entries(s.counts).sort((a, b) => b[1] - a[1]).map(([k, v]) => '<tr><td>' + esc(k) + '</td><td>' + v + '</td><td>' + (s.uniqueSessions[k] || 0) + '</td></tr>').join('');
  const funnel = s.funnel.map(f => '<tr><td>' + esc(f.event) + '</td><td>' + f.sessions + '</td></tr>').join('');
  const books = Object.entries(s.bookClicksByService).map(([k, v]) => '<tr><td>' + esc(k) + '</td><td>' + v + '</td></tr>').join('') || '<tr><td colspan="2">None yet</td></tr>';
  res.type('html').send('<!doctype html><html><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Detail Lens staging stats</title><style>body{font-family:system-ui;background:#0b0b0d;color:#eee;padding:16px}table{border-collapse:collapse;margin:8px 0 20px}td,th{border:1px solid #333;padding:6px 10px;text-align:left}h1{color:#d4af37}</style></head><body><h1>Detail Lens v2 · staging stats</h1><p>Anonymous events only. Total events: ' + s.total + '. First: ' + esc(s.first || '-') + ' · Last: ' + esc(s.last || '-') + '</p><h2>Funnel (unique sessions)</h2><table><tr><th>Step</th><th>Sessions</th></tr>' + funnel + '</table><h2>All events</h2><table><tr><th>Event</th><th>Count</th><th>Sessions</th></tr>' + rows + '</table><h2>Book clicks by service</h2><table>' + books + '</table><h2>Price source</h2><p>' + esc(p.source) + ' · last live pull ' + esc(p.lastSuccess || '-') + (p.lastError ? ' · last error: ' + esc(p.lastError) : '') + '</p><p>Note: on the free Render plan the disk is ephemeral, so events reset on redeploy or restart.</p></body></html>');
});
app.get('/admin/stats.json', adminAuth, (req, res) => res.json({ events: events.stats(), prices: prices.status() }));

app.use(express.static(path.join(__dirname, 'public'), { maxAge: '5m', index: 'index.html' }));

if (require.main === module) {
  prices.start();
  app.listen(PORT, () => console.log('Detail Lens v2 staging listening on ' + PORT));
}
module.exports = app;
