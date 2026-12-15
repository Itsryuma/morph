/* MORPH — Guided experience: onboarding hints, live animated preview while drawing, template thumbnails. */
'use strict';

/* ---------- Onboarding hints (shown once per screen) ---------- */
const HINTS = {
  draw: 'Draw on the canvas with the pencil, or start from a template on the left. When you are happy, press "Animate it".',
  animate: 'Your pixels are alive. Pick a motion on the left, move your mouse over the art, or try Workflow mode below: no code needed.',
  pattern: 'Edit the formula at the bottom and the art updates as you type. Drag the sliders on the right, or press Mutate.',
};
const HINT_KEY = 'morph-hints-seen-v1';
let hintsSeen = new Set();
try { hintsSeen = new Set(JSON.parse(localStorage.getItem(HINT_KEY) || '[]')); } catch (e) { /* storage unavailable */ }
let hintTimer = 0;

function hideHint() {
  $('hint').hidden = true;
  clearTimeout(hintTimer);
}
function showHint(mode) {
  if (!HINTS[mode] || hintsSeen.has(mode)) { hideHint(); return; }
  hintsSeen.add(mode);
  try { localStorage.setItem(HINT_KEY, JSON.stringify([...hintsSeen])); } catch (e) { /* ignore */ }
  $('hintText').textContent = HINTS[mode];
  $('hint').hidden = false;
  clearTimeout(hintTimer);
  hintTimer = setTimeout(hideHint, 9000);
}
$('hintClose').addEventListener('click', hideHint);
canvas.addEventListener('pointerdown', () => { if (!$('hint').hidden) hideHint(); });

/* ---------- Live preview: the drawing, moving with the current motion ---------- */
const pv = $('preview'), pctx = pv.getContext('2d');
let pvFrame = 0;
function renderPreview() {
  if (++pvFrame % 2) return;                 // every other frame is plenty for a thumbnail
  const w = pv.width, h = pv.height;
  pctx.fillStyle = themeBg;
  pctx.fillRect(0, 0, w, h);
  if (!art.size) {
    pctx.fillStyle = 'rgba(255,255,255,.4)';
    pctx.font = '22px system-ui, sans-serif';
    pctx.textAlign = 'center';
    pctx.fillText('Draw something to see it move', w / 2, h / 2);
    pctx.textAlign = 'start';
    return;
  }
  const m = state.morph, fx = m.dx ? m.dx.fn : null, fy = m.dy ? m.dy.fn : null;
  const unit = Math.min(w / 3.1, h / 2.1), cx = w / 2, cy = h / 2, sz = Math.max(1.5, unit * 2 / GH);
  S.t = state.t; S.mx = 99; S.my = 99;
  let lastCol = '';
  for (const [k, c] of art) {
    const gx = k % GW, gy = (k / GW) | 0;
    const bx = (gx + 0.5 - GW / 2) / (GH / 2), by = -(gy + 0.5 - GH / 2) / (GH / 2);
    S.x = bx; S.y = by; S.r = Math.sqrt(bx * bx + by * by); S.a = Math.atan2(by, bx); S.n = hash2(gx * 7 + 3, gy * 13 + 1);
    let X = bx, Y = by;
    if (fx) { const d = fx(); X += d > 5 ? 5 : d < -5 ? -5 : d; }
    if (fy) { const d = fy(); Y += d > 5 ? 5 : d < -5 ? -5 : d; }
    const col = `rgb(${c})`;
    if (col !== lastCol) { pctx.fillStyle = col; lastCol = col; }
    pctx.fillRect(cx + X * unit - sz / 2, cy - Y * unit - sz / 2, sz, sz);
  }
}

/* ---------- Template thumbnails (rendered from each template's own code) ---------- */
function templateThumb(code) {
  try {
    const grid = runDrawing(parseDrawing(code));
    const c = document.createElement('canvas');
    c.width = GW; c.height = GH;
    const g = c.getContext('2d');
    g.fillStyle = '#10232a';
    g.fillRect(0, 0, GW, GH);
    for (const [k, col] of grid) {
      g.fillStyle = `rgb(${col})`;
      g.fillRect(k % GW, (k / GW) | 0, 1, 1);
    }
    return `#10232a url(${c.toDataURL()}) center / cover no-repeat`;
  } catch (e) {
    return 'linear-gradient(135deg,#2a1a2e,#f4a6c1)';
  }
}
