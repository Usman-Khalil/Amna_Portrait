import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server/index.js';
import { generate } from '../scripts/generate-ascii.js';

let server, base;
test.before(async () => {
  await generate();
  server = createApp().listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => { server.closeAllConnections?.(); server.close(); });

test('GET /api/health', async () => {
  const r = await fetch(`${base}/api/health`);
  assert.equal(r.status, 200);
  assert.equal((await r.json()).status, 'ok');
});

test('GET /api/portrait returns a consistent grid', async () => {
  const r = await fetch(`${base}/api/portrait`);
  assert.equal(r.status, 200);
  const p = await r.json();
  assert.equal(Buffer.from(p.data, 'base64').length, p.cols * p.rows);
});

test('serves static portrait data for GitHub Pages-compatible frontend', async () => {
  const r = await fetch(`${base}/data/portrait.json`);
  assert.equal(r.status, 200);
  const p = await r.json();
  assert.equal(Buffer.from(p.data, 'base64').length, p.cols * p.rows);
});

test('serves the frontend', async () => {
  const r = await fetch(`${base}/`);
  assert.equal(r.status, 200);
  assert.match(await r.text(), /ASCII Portrait/);
});
