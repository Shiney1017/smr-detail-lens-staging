'use strict';
const test = require('node:test');
const assert = require('node:assert');
const os = require('os');
const path = require('path');
process.env.EVENTS_PATH = path.join(os.tmpdir(), 'dl-test-events-' + process.pid + '.jsonl');
process.env.ADMIN_PASSWORD = 'test-admin-password';
process.env.CACHE_PATH = path.join(os.tmpdir(), 'dl-test-cache-' + process.pid + '.json');
const app = require('../server');
const prices = require('../lib/prices');

let server, base;
test.before(async () => {
  await prices.refresh();
  await new Promise(r => { server = app.listen(0, () => { base = 'http://127.0.0.1:' + server.address().port; r(); }); });
});
test.after(() => server.close());

test('home page is noindex and has staging banner', async () => {
  const r = await fetch(base + '/');
  const html = await r.text();
  assert.equal(r.status, 200);
  assert.match(r.headers.get('x-robots-tag'), /noindex/);
  assert.match(html, /<meta name="robots" content="noindex,nofollow">/);
  assert.match(html, /Staging preview/);
  assert.match(html, /Get your exact price in 60 seconds/);
  assert.ok(!/573-9736|289-1386|Detail Freedom|\bNick\b/.test(html));
});

test('menu API serves prices and never leaks the Square token', async () => {
  const r = await fetch(base + '/api/menu');
  const txt = await r.text();
  const m = JSON.parse(txt);
  assert.ok(m.services.length >= 3);
  if (process.env.SQUARE_ACCESS_TOKEN) assert.ok(!txt.includes(process.env.SQUARE_ACCESS_TOKEN));
  assert.ok(['square', 'snapshot'].includes(m.source));
});

test('fallback: when Square fails, snapshot is used and labeled "starting at"', async () => {
  const ok = await prices.refresh(async () => ({ ok: false, status: 500 }));
  assert.equal(ok, false);
  const m = prices.getMenu();
  assert.ok(m.services.length >= 3);
  if (m.source !== 'square') assert.equal(m.priceQualifier, 'starting at');
  await prices.refresh();
});

test('events: accepts allowed anonymous events, rejects unknown, strips unexpected fields', async () => {
  let r = await fetch(base + '/api/events', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ event: 'opened', sid: 'abc123', email: 'x@y.z', phone: '5551234567' }) });
  assert.equal(r.status, 202);
  r = await fetch(base + '/api/events', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ event: 'hack' }) });
  assert.equal(r.status, 400);
  const log = require('fs').readFileSync(process.env.EVENTS_PATH, 'utf8');
  assert.ok(!log.includes('x@y.z') && !log.includes('5551234567'));
});

test('photo endpoint is a disabled stub', async () => {
  const r = await fetch(base + '/api/photos', { method: 'POST' });
  assert.equal(r.status, 503);
});

test('admin stats requires the password', async () => {
  let r = await fetch(base + '/admin/stats');
  assert.equal(r.status, 401);
  r = await fetch(base + '/admin/stats', { headers: { Authorization: 'Basic ' + Buffer.from('admin:wrong').toString('base64') } });
  assert.equal(r.status, 401);
  r = await fetch(base + '/admin/stats', { headers: { Authorization: 'Basic ' + Buffer.from('admin:test-admin-password').toString('base64') } });
  assert.equal(r.status, 200);
});
