import sharp from 'sharp';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import config from '../config.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export async function generate() {
  const src = path.join(root, config.photo);
  const { crop, cols, cellAspect } = config;
  const rows = Math.round((crop.height / crop.width) * cols * cellAspect);

  // Step 1: fix orientation (rotate first so the crop happens on the upright image).
  const upright = await sharp(src).rotate(config.rotate).toBuffer();

  // Step 2: crop, grayscale, boost local contrast, sharpen, downsample to the cell grid.
  const { data, info } = await sharp(upright)
    .extract(crop)
    .grayscale()
    .clahe({ width: 64, height: 64, maxSlope: 3 })
    .normalise()
    .sharpen({ sigma: 1.2 })
    .resize(cols, rows, { fit: 'fill', kernel: 'lanczos3' })
    .raw()
    .toBuffer({ resolveWithObject: true });

  const payload = {
    cols: info.width,
    rows: info.height,
    ramp: config.ramp,
    generatedAt: new Date().toISOString(),
    data: data.toString('base64') // one byte (0-255 brightness) per cell
  };

  const out = path.join(root, config.output);
  await fs.mkdir(path.dirname(out), { recursive: true });
  await fs.writeFile(out, JSON.stringify(payload));
  return { out, cols: payload.cols, rows: payload.rows, bytes: data.length };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  generate()
    .then((r) => console.log(`Generated ${r.cols}x${r.rows} (${r.bytes} cells) -> ${r.out}`))
    .catch((e) => { console.error('Generation failed:', e.message); process.exit(1); });
}
