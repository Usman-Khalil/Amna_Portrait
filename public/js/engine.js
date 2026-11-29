// Canvas renderer: static base layer + sparse updates for only the cells that are moving.
export class AsciiEngine {
  constructor(canvas, { cols, rows, ramp, data }) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.base = document.createElement('canvas');
    this.bctx = this.base.getContext('2d');
    this.W = cols; this.H = rows;
    this.ramp = ramp; this.N = ramp.length;
    this.raw = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    const n = cols * rows;
    this.LV = new Uint8Array(n);
    this.dx = new Float32Array(n); this.dy = new Float32Array(n);
    this.vx = new Float32Array(n); this.vy = new Float32Array(n);
    this.scr = new Float32Array(n); this.seen = new Int32Array(n);
    this.cand = new Int32Array(n); this.act = new Int32Array(n); this.nxt = new Int32Array(n);
    this.actN = 0; this.stamp = 0;
    this.inv = false; this.attract = false;
    this.mx = -1e4; this.my = -1e4; this.ripples = [];
    this.INTRO = 3;
    this.reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.t0 = performance.now(); this.last = this.t0;
    this.levels();
    this.tick = this.tick.bind(this);
  }

  levels() {
    const { raw, LV, N, inv } = this;
    for (let i = 0; i < raw.length; i++) {
      const b = inv ? 255 - raw[i] : raw[i];
      LV[i] = Math.min(N - 1, Math.floor((b / 256) * N));
    }
  }

  resize(availW, availH) {
    const { W, H } = this;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.cw = availW / W;
    this.ch = availH / H;
    const { cv, cw, ch, dpr } = this;
    cv.style.width = cw * W + 'px';
    cv.style.height = ch * H + 'px';
    cv.width = Math.ceil(cw * W * dpr);
    cv.height = Math.ceil(ch * H * dpr);
    this.buildAtlas();
    this.buildBase();
  }

  buildAtlas() {
    const { cw, ch, dpr, N, ramp, inv } = this;
    const gw = (this.gw = Math.ceil(cw * dpr));
    const gh = (this.gh = Math.ceil(ch * dpr));
    const atlas = (this.atlas = document.createElement('canvas'));
    atlas.width = gw * N; atlas.height = gh;
    const a = atlas.getContext('2d');
    a.font = `bold ${gh * 0.95}px 'Courier New',monospace`;
    a.textBaseline = 'middle'; a.textAlign = 'center';
    a.fillStyle = inv ? '#000' : '#fff';
    const sx = gw / (a.measureText('M').width || 1);
    for (let k = 1; k < N; k++) {
      a.save(); a.translate(k * gw + gw / 2, gh / 2); a.scale(sx, 1);
      a.fillText(ramp[k], 0, 0); a.restore();
    }
  }

  buildBase() {
    const { base, bctx, cv, W, H, LV, atlas, gw, gh, cw, ch, dpr, inv } = this;
    base.width = cv.width; base.height = cv.height;
    bctx.fillStyle = inv ? '#fff' : '#000';
    bctx.fillRect(0, 0, base.width, base.height);
    for (let j = 0; j < H; j++) {
      for (let i = 0; i < W; i++) {
        const id = LV[j * W + i];
        if (id > 0) bctx.drawImage(atlas, id * gw, 0, gw, gh, Math.round(i * cw * dpr), Math.round(j * ch * dpr), gw, gh);
      }
    }
  }

  setInverted(v) { this.inv = v; this.levels(); this.buildAtlas(); this.buildBase(); }
  setAttract(v) { this.attract = v; }
  replay() { this.t0 = performance.now(); }

  pointerMove(x, y) { this.mx = x; this.my = y; }
  pointerLeave() { this.mx = this.my = -1e4; }
  ripple(x, y) {
    this.mx = x; this.my = y;
    this.ripples.push({ x, y, t: performance.now() });
    if (this.ripples.length > 3) this.ripples.shift();
  }

  start() { requestAnimationFrame(this.tick); }

  tick(now) {
    const { ctx, cv, base, atlas, gw, gh, cw, ch, dpr, W, H, N, LV } = this;
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
    const t = (now - this.t0) / 1000;
    const bg = this.inv ? '#fff' : '#000';

    if (!this.reduce && t < this.INTRO) {
      const p = (t / this.INTRO) * (H + 12);
      const done = Math.max(0, Math.min(H, p - 12));
      ctx.fillStyle = bg; ctx.fillRect(0, 0, cv.width, cv.height);
      if (done > 0) { const hh = Math.round(done * ch * dpr); ctx.drawImage(base, 0, 0, cv.width, hh, 0, 0, cv.width, hh); }
      for (let j = Math.floor(done); j < Math.min(H, Math.floor(p)); j++) {
        for (let i = 0; i < W; i++) {
          const id = Math.random() < 0.5 ? 1 + Math.floor(Math.random() * (N - 1)) : LV[j * W + i];
          if (id > 0) ctx.drawImage(atlas, id * gw, 0, gw, gh, Math.round(i * cw * dpr), Math.round(j * ch * dpr), gw, gh);
        }
      }
      requestAnimationFrame(this.tick); return;
    }

    ctx.drawImage(base, 0, 0);
    const stamp = ++this.stamp;
    let cn = 0;
    const { seen, cand, dx, dy, vx, vy, scr } = this;
    const add = (k) => { if (seen[k] !== stamp) { seen[k] = stamp; cand[cn++] = k; } };
    for (let a = 0; a < this.actN; a++) add(this.act[a]);

    const S = W / 190, R = cw * 16 * S, R2 = R * R, sgn = this.attract ? -1 : 1;
    const { mx, my } = this;
    if (mx > -1e3) {
      const i0 = Math.max(0, Math.floor((mx - R) / cw)), i1 = Math.min(W - 1, Math.ceil((mx + R) / cw));
      const j0 = Math.max(0, Math.floor((my - R) / ch)), j1 = Math.min(H - 1, Math.ceil((my + R) / ch));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) add(j * W + i);
    }

    this.ripples = this.ripples.filter((r) => now - r.t < 2500);
    const ripples = this.ripples;
    for (const r of ripples) {
      const a = (now - r.t) / 1000, rr = a * cw * 60 * S, w = cw * 7 * S;
      const lo = Math.max(0, rr - w), lo2 = lo * lo, hi2 = (rr + w) * (rr + w);
      for (let j = 0; j < H; j++) {
        const ry = (j + 0.5) * ch - r.y;
        for (let i = 0; i < W; i++) {
          const rx = (i + 0.5) * cw - r.x, d2 = rx * rx + ry * ry;
          if (d2 >= lo2 && d2 <= hi2) add(j * W + i);
        }
      }
    }

    let nn = 0;
    ctx.fillStyle = bg;
    for (let c = 0; c < cn; c++) {
      const k = cand[c], i = k % W, j = (k - i) / W, bx = (i + 0.5) * cw, by = (j + 0.5) * ch;
      let boost = 0, ax = 0, ay = 0;
      const ex = bx - mx, ey = by - my, d2 = ex * ex + ey * ey;
      if (d2 < R2) {
        const f = 1 - Math.sqrt(d2) / R, ff = f * f;
        ay -= ff * sgn * 1.8; boost += ff * 5;
        if (ff > 0.25 && Math.random() < 0.08) scr[k] = 0.2;
      }
      for (const r of ripples) {
        const a = (now - r.t) / 1000, rr = a * cw * 60 * S, w = cw * 7 * S;
        const rx = bx - r.x, ry = by - r.y, d = Math.sqrt(rx * rx + ry * ry), e = Math.abs(d - rr);
        if (e < w) {
          const amp = (1 - e / w) * Math.exp(-a * 1.1);
          boost += amp * 6; ay -= amp * 1.3;
        }
      }
      vx[k] = (vx[k] + ax - dx[k] * 0.06) * 0.86; vy[k] = (vy[k] + ay - dy[k] * 0.06) * 0.86;
      dx[k] += vx[k]; dy[k] += vy[k];

      let id = LV[k];
      if (scr[k] > 0) { scr[k] -= dt; id = 1 + Math.floor(Math.random() * (N - 1)); }
      else id = Math.min(N - 1, id + Math.round(boost));

      const px = Math.round(i * cw * dpr), py = Math.round(j * ch * dpr);
      ctx.fillRect(px, py, gw, gh);
      if (id > 0) ctx.drawImage(atlas, id * gw, 0, gw, gh, Math.round(px + dx[k] * dpr), Math.round(py + dy[k] * dpr), gw, gh);
      if (Math.abs(dx[k]) + Math.abs(dy[k]) > 0.2 || Math.abs(vx[k]) + Math.abs(vy[k]) > 0.05 || scr[k] > 0) this.nxt[nn++] = k;
      else { dx[k] = dy[k] = vx[k] = vy[k] = 0; }
    }
    const tmp = this.act; this.act = this.nxt; this.nxt = tmp; this.actN = nn;
    requestAnimationFrame(this.tick);
  }
}
