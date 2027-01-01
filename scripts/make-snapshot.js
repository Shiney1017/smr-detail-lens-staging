// Refresh the committed fallback snapshot from Square (read-only). Usage: node scripts/make-snapshot.js
'use strict';
const fs = require('fs');
const prices = require('../lib/prices');
(async () => {
  const objects = await prices.fetchSquareObjects();
  const out = { fetchedAt: new Date().toISOString(), note: 'Read-only Square catalog snapshot for fallback pricing', objects: prices.slim(objects) };
  fs.writeFileSync(prices.SNAPSHOT_PATH, JSON.stringify(out));
  console.log('snapshot written:', out.objects.length, 'items at', out.fetchedAt);
})().catch(e => { console.error('snapshot failed:', e.message); process.exit(1); });
