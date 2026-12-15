/* MORPH — App state, pattern renderer (field/contour/liquid) and particle renderer. */
'use strict';

/* =====================================================================
 * 5. APP STATE
 * ===================================================================== */
const $ = id => document.getElementById(id);
const canvas = $('stage'), ctx = canvas.getContext('2d');
let W = 0, H = 0, DPR = 1;

const state = {
  mode: 'pattern',
  t: 0, playing: true, speed: 1,
  pattern: { src: '', fn: null, params: [], style: 'field', palette: 'Ocean Glass', quality: 170, preset: 0 },
  morph: { style: 'particles', glow: 0.55, trails: 0.55, force: 1, size: 0.8, draw: 0, motion: 0,
           dx: null, dy: null, dxParams: [], dyParams: [] },
};
// Transition (morph between two formulas + palettes)
const fade = { fn: null, lut: null, k: 1, dur: 1.1 };
const PARAM_DEFAULTS = {};

function ensureParam(name) {
  if (!(name in P)) P[name] = PARAM_DEFAULTS[name] ?? 1;
}
function setParamDefaults(obj) {
  for (const k in obj) { PARAM_DEFAULTS[k] = obj[k]; P[k] = obj[k]; }
}

/* =====================================================================
 * 6. PATTERN RENDERER (field / contour / liquid)
 * ===================================================================== */
const field = document.createElement('canvas');
const fctx = field.getContext('2d');
let fimg = null;
const blendLut = new Float32Array(256 * 3);

function renderPattern() {
  const st = state.pattern;
  const q = st.style === 'contour' ? Math.min(380, Math.round(st.quality * 1.5)) : st.quality;
  const cols = q, rows = Math.max(2, Math.round(q * H / W));
  if (field.width !== cols || field.height !== rows) {
    field.width = cols; field.height = rows;
    fimg = fctx.createImageData(cols, rows);
  }
  const px = fimg.data, asp = cols / rows, t = state.t;
  const fn = st.fn, oldFn = fade.k < 1 ? fade.fn : null;
  const e = fade.k < 1 ? fade.k * fade.k * (3 - 2 * fade.k) : 1;

  let lut = LUTS[st.palette];
  if (oldFn || (fade.k < 1 && fade.lut)) {
    const a = fade.lut || lut;
    for (let i = 0; i < blendLut.length; i++) blendLut[i] = a[i] + (lut[i] - a[i]) * e;
    lut = blendLut;
  }
  const liquid = st.style === 'liquid', contour = st.style === 'contour';
  const bgR = lut[12 * 3], bgG = lut[12 * 3 + 1], bgB = lut[12 * 3 + 2];
  S.t = t;

  let o = 0;
  for (let j = 0; j < rows; j++) {
    const y = 1 - 2 * (j + 0.5) / rows;
    for (let i = 0; i < cols; i++) {
      const x = (2 * (i + 0.5) / cols - 1) * asp;
      let X = x, Y = y;
      if (liquid) {   // domain warp: bend space before the formula sees it
        X = x + 0.32 * Math.sin(y * 2.7 + t * 0.6) + 0.15 * Math.sin(y * 5.3 - t * 0.9);
        Y = y + 0.32 * Math.cos(x * 2.3 - t * 0.5) + 0.15 * Math.cos(x * 4.7 + t * 0.8);
      }
      S.x = X; S.y = Y; S.r = Math.sqrt(X * X + Y * Y); S.a = Math.atan2(Y, X); S.n = hash2(i, j);
      let v = fn ? fn() : 0;
      if (oldFn) { const ov = oldFn(); v = ov + (v - ov) * e; }
      const u = clamp01(v * 0.5 + 0.5);
      const li = (u * 255) | 0;
      let r = lut[li * 3], g = lut[li * 3 + 1], b = lut[li * 3 + 2];
      if (contour) {   // bands follow the raw value, so clipped regions don't flood with light
        const f = (v * 0.5 + 0.5) * 12, d = Math.abs(f - Math.round(f));
        const line = Math.max(0, 1 - d / 0.11);
        const glow = line * line * 1.25;
        r = bgR * 0.7 + r * glow; g = bgG * 0.7 + g * glow; b = bgB * 0.7 + b * glow;
      }
      px[o] = r; px[o + 1] = g; px[o + 2] = b; px[o + 3] = 255;
      o += 4;
    }
  }
  fctx.putImageData(fimg, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(field, 0, 0, W, H);
}

/* =====================================================================
 * 7. MORPH RENDERER (drawing -> pixels / glowing particles)
 * ===================================================================== */
const layer = document.createElement('canvas'), lctx = layer.getContext('2d');
const bloom = document.createElement('canvas'), bctx = bloom.getContext('2d');
const parts = { count: 0, bx: null, by: null, n: null, sx: null, sy: null, groups: [], build: 1 };

function buildParticles(grid, assemble) {
  const keys = [...grid.keys()], c = keys.length;
  parts.count = c;
  parts.bx = new Float32Array(c); parts.by = new Float32Array(c); parts.n = new Float32Array(c);
  parts.sx = new Float32Array(c); parts.sy = new Float32Array(c);
  const groups = new Map();
  keys.forEach((key, i) => {
    const gx = key % GW, gy = (key / GW) | 0;
    parts.bx[i] = (gx + 0.5 - GW / 2) / (GH / 2);
    parts.by[i] = -(gy + 0.5 - GH / 2) / (GH / 2);
    parts.n[i] = hash2(gx * 7 + 3, gy * 13 + 1);
    const a = Math.random() * Math.PI * 2, d = 1.2 + Math.random() * 1.5;
    parts.sx[i] = Math.cos(a) * d; parts.sy[i] = Math.sin(a) * d;
    const col = grid.get(key), ck = col.join(',');
    if (!groups.has(ck)) groups.set(ck, { css: `rgb(${ck})`, idx: [] });
    groups.get(ck).idx.push(i);
  });
  parts.groups = [...groups.values()].map(g => ({ css: g.css, idx: Int32Array.from(g.idx) }));
  // Bounding box of the drawing, so small drawings are framed large on screen
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < c; i++) {
    x0 = Math.min(x0, parts.bx[i]); x1 = Math.max(x1, parts.bx[i]);
    y0 = Math.min(y0, parts.by[i]); y1 = Math.max(y1, parts.by[i]);
  }
  parts.box = c ? { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: Math.max(0.6, x1 - x0), h: Math.max(0.6, y1 - y0) }
                : { cx: 0, cy: 0, w: 3, h: 2 };
  parts.build = assemble ? 0 : 1;
}

/** Visible area not covered by the side/bottom panels, so the art stays centred. */
function artRect() {
  if (document.body.classList.contains('noui')) return { x: 0, y: 0, w: W, h: H };
  const l = $('leftPanel').getBoundingClientRect(), r = $('rightPanel').getBoundingClientRect();
  const b = $('bottomPanel').getBoundingClientRect();
  const x0 = l.right, x1 = r.left > l.right + 200 ? r.left : W, y0 = 70, y1 = b.top > y0 + 150 ? b.top : H;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

function renderMorph(dt) {
  const m = state.morph, rect = artRect();
  const box = parts.box || { cx: 0, cy: 0, w: 3, h: 2 };
  const unit = Math.min(rect.w * 0.72 / box.w, rect.h * 0.72 / box.h);
  // Screen position of the drawing's origin, chosen so the drawing's box sits centred in the free area
  const cx = rect.x + rect.w / 2 - box.cx * unit, cy = rect.y + rect.h / 2 + box.cy * unit;
  const cell = unit * 2 / GH;
  if (parts.build < 1) parts.build = Math.min(1, parts.build + dt / 1.6);
  const be = 1 - Math.pow(1 - parts.build, 3);

  if (layer.width !== canvas.width || layer.height !== canvas.height) {
    layer.width = canvas.width; layer.height = canvas.height;
    bloom.width = Math.ceil(canvas.width / 4); bloom.height = Math.ceil(canvas.height / 4);
  }
  lctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const particles = m.style === 'particles';
  if (particles && m.trails > 0) {
    lctx.globalCompositeOperation = 'source-over';
    lctx.fillStyle = `rgba(${themeBgRgb},${(1 - m.trails * 0.93).toFixed(3)})`;
    lctx.fillRect(0, 0, W, H);
  } else {
    lctx.clearRect(0, 0, W, H);
  }

  const fx = m.dx ? m.dx.fn : null, fy = m.dy ? m.dy.fn : null;
  const mouseOn = mouse.inside, mxu = (mouse.x - cx) / unit, myu = -(mouse.y - cy) / unit;
  S.mx = mxu; S.my = myu; S.t = state.t;
  const R = 0.35, R2 = R * R, push = 0.22 * m.force;
  const sz = particles ? cell * m.size : cell + 0.6;
  const half = sz / 2;

  for (const g of parts.groups) {
    lctx.fillStyle = g.css;
    const idx = g.idx;
    for (let k = 0; k < idx.length; k++) {
      const i = idx[k];
      const bx = parts.bx[i], by = parts.by[i];
      S.x = bx; S.y = by; S.r = Math.sqrt(bx * bx + by * by); S.a = Math.atan2(by, bx); S.n = parts.n[i];
      let X = bx, Y = by;
      if (fx) { const d = fx(); X += d > 5 ? 5 : d < -5 ? -5 : d; }
      if (fy) { const d = fy(); Y += d > 5 ? 5 : d < -5 ? -5 : d; }
      if (be < 1) { X += parts.sx[i] * (1 - be); Y += parts.sy[i] * (1 - be); }
      if (mouseOn) {
        const ddx = X - mxu, ddy = Y - myu, d2 = ddx * ddx + ddy * ddy;
        if (d2 < R2) {
          const d = Math.sqrt(d2) || 1e-3, f = (1 - d / R) * push;
          X += ddx / d * f; Y += ddy / d * f;
        }
      }
      lctx.fillRect(cx + X * unit - half, cy - Y * unit - half, sz, sz);
    }
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = themeBg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(layer, 0, 0);
  if (m.glow > 0) {   // cheap bloom: blur a quarter-size copy, add it back on top
    bctx.clearRect(0, 0, bloom.width, bloom.height);
    bctx.filter = 'blur(3px)';
    bctx.drawImage(layer, 0, 0, bloom.width, bloom.height);
    bctx.filter = 'none';
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = m.glow;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(bloom, 0, 0, canvas.width, canvas.height);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
