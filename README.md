# ASCII Portrait

Interactive ASCII-art portrait website. A Node.js pipeline turns a photo into a brightness grid,
an Express server serves it over an API, and the browser renders it live on a canvas with
mouse/touch physics, ripples, an intro animation, and a black/white invert mode.

## Links
- **Live site:** https://usman-khalil.github.io/Ascii-Portrait/
- **Repository:** https://github.com/Usman-Khalil/Ascii-Portrait

## Stack
- **Backend:** Node.js (ESM), Express, helmet, compression, dotenv
- **Image pipeline:** sharp (rotate, crop, CLAHE contrast, sharpen, resample)
- **Frontend:** vanilla ES modules + Canvas 2D (no bundler)
- **Tests:** node:test

## Structure
```
assets/photo.jpg           source photo
config.js                  rotation, crop, columns, character ramp
scripts/generate-ascii.js  photo -> data/portrait.json
server/index.js            Express app (createApp)
server/routes/api.js       /api/health, /api/portrait
public/                    index.html, css/, js/engine.js, js/main.js
tests/api.test.js          API + frontend smoke tests
Dockerfile
```

## Run
```bash
npm install
npm run generate     # builds data/portrait.json from assets/photo.jpg
npm start            # http://localhost:3000
npm run dev          # auto-restart with nodemon
npm test
```

## Change the photo or detail
1. Replace `assets/photo.jpg`.
2. Edit `config.js` (`rotate`, `crop`, `cols`). More `cols` = sharper, heavier.
3. Run `npm run generate` and restart.

## API (Node.js server)
- `GET /api/health` -> `{ status, uptime }`
- `GET /api/portrait` -> `{ cols, rows, ramp, generatedAt, data }` (`data` is base64, one brightness byte per cell)

The GitHub Pages deployment is static and does not provide these API endpoints.

## Docker
```bash
docker build -t ascii-portrait .
docker run -p 3000:3000 ascii-portrait
```

## GitHub Pages
GitHub Pages hosts the static frontend; it does not run the Express API. The Pages workflow
generates the portrait JSON, publishes it alongside the frontend, and deploys on pushes to
`main`. The public site is available at https://usman-khalil.github.io/Ascii-Portrait/.
