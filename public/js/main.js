import { AsciiEngine } from './engine.js';

const $ = (id) => document.getElementById(id);
const canvas = $('c'), stage = $('stage'), status = $('status');

async function boot() {
  let portrait;
  try {
    const res = await fetch(new URL('../data/portrait.json', import.meta.url));
    if (!res.ok) throw new Error((await res.json()).error || res.statusText);
    portrait = await res.json();
  } catch (err) {
    status.textContent = 'Could not load portrait: ' + err.message;
    return;
  }

  const engine = new AsciiEngine(canvas, portrait);
  const fit = () => engine.resize(stage.clientWidth, stage.clientHeight);
  fit();
  new ResizeObserver(fit).observe(stage);

  const local = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  canvas.addEventListener('pointermove', (e) => engine.pointerMove(...local(e)));
  canvas.addEventListener('pointerdown', (e) => engine.ripple(...local(e)));
  canvas.addEventListener('pointerleave', () => engine.pointerLeave());

  let inv = false, attract = false;
  $('bInv').onclick = () => {
    inv = !inv;
    document.documentElement.dataset.theme = inv ? 'inv' : '';
    engine.setInverted(inv);
  };
  $('bMode').onclick = () => {
    attract = !attract;
    engine.setAttract(attract);
    $('bMode').textContent = 'Mode: ' + (attract ? 'sink' : 'rise');
  };
  $('bReplay').onclick = () => engine.replay();
  status.textContent = 'move over the portrait to make characters rise; click for an upward ripple';
  engine.start();
}
boot();
