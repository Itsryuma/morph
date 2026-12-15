/* MORPH — Hand-tuned colour palettes, turned into 256-entry lookup tables. */
'use strict';

/* =====================================================================
 * 2. PALETTES (hand-tuned gradient stops -> 256-entry lookup tables)
 * ===================================================================== */
const PALETTES = {
  'Ocean Glass': ['#02070f', '#05263d', '#0b5e7c', '#2fa6b9', '#9be7dc', '#effff9'],
  'Ember':       ['#080305', '#2c0a10', '#7d1c18', '#d4542a', '#f9a25a', '#fff0d2'],
  'Gold Leaf':   ['#060504', '#241a0b', '#5e431a', '#b48535', '#e9c77a', '#fff6dc'],
  'Sakura':      ['#0e070d', '#3a1630', '#86345f', '#d9799f', '#f7c3d5', '#fff5f8'],
  'Aurora':      ['#02050d', '#071f2c', '#0f5e55', '#3fb07f', '#a7e8b0', '#d9cdff'],
  'Violet Dusk': ['#06040d', '#1f1240', '#4f2c86', '#a64f9b', '#ee8d8a', '#ffe0b8'],
  'Ink':         ['#f3eee3', '#ddd5c4', '#a39d92', '#5d5a5f', '#2a2a33', '#0e0f16'],
  'Moss':        ['#050806', '#14231a', '#2e4a2d', '#6b8a46', '#c4c98a', '#f4f1d8'],
};
function hexToRgb(h) {
  h = h.replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
function buildLut(stops) {
  const cs = stops.map(hexToRgb), lut = new Float32Array(256 * 3);
  for (let i = 0; i < 256; i++) {
    const f = i / 255 * (cs.length - 1), k = Math.min(cs.length - 2, Math.floor(f)), u = f - k;
    const s = u * u * (3 - 2 * u);   // smooth blend between stops
    for (let c = 0; c < 3; c++) lut[i * 3 + c] = cs[k][c] + (cs[k + 1][c] - cs[k][c]) * s;
  }
  return lut;
}
const LUTS = {};
for (const k in PALETTES) LUTS[k] = buildLut(PALETTES[k]);
const gradCss = stops => `linear-gradient(90deg, ${stops.join(', ')})`;
