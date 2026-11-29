import { Router } from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import config from '../../config.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const router = Router();
let cache = null;

async function loadPortrait() {
  if (cache) return cache;
  const raw = await fs.readFile(path.join(root, config.output), 'utf8');
  cache = JSON.parse(raw);
  return cache;
}

router.get('/health', (_req, res) => {
  res.json({ status: 'ok', uptime: process.uptime() });
});

router.get('/portrait', async (_req, res) => {
  try {
    const portrait = await loadPortrait();
    res.set('Cache-Control', 'public, max-age=3600');
    res.json(portrait);
  } catch (err) {
    if (err.code === 'ENOENT') {
      return res.status(503).json({ error: 'Portrait data not generated. Run: npm run generate' });
    }
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
