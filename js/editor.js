/* MORPH — Pixel-art editor: pencil, eraser, fill, line, rect, circle, picker, mirror, undo/redo. */
'use strict';

/* =====================================================================
 * 8b. PIXEL EDITOR (pencil, eraser, fill, line, rect, circle, picker)
 * ===================================================================== */
let art = new Map();          // key = y*GW + x  ->  [r, g, b]
const ed = { tool: 'pencil', size: 2, color: [244, 166, 193], mirror: false, grid: true,
             down: false, start: null, last: null, hover: null, undo: [], redo: [] };
const SWATCHES = ['#ffffff', '#cfd2dc', '#7c7f8f', '#2b2d38', '#000000', '#5a3826',
                  '#f4a6c1', '#e77fa5', '#ffd9e6', '#ff8f5a', '#ffc58a', '#f6d55c',
                  '#4caf6a', '#2f4a2a', '#2a9d8f', '#5fd3e6', '#3a7bd5', '#173a5e',
                  '#8e5bd6', '#c9b6ff', '#e8473f', '#9be7dc', '#e9c77a', '#6b8a46'];
const TOOLS = [
  ['pencil', 'Pencil', 'B', '<path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/>'],
  ['eraser', 'Eraser', 'E', '<path d="M7 20h10"/><path d="M4 15l9-9 6 6-7 7H8z"/>'],
  ['fill',   'Fill',   'G', '<path d="M5 12l7-7 7 7-7 7z"/><path d="M19 15c1 2 2 3 1 4s-2 0-2-1 1-2 1-3"/>'],
  ['line',   'Line',   'L', '<path d="M5 19L19 5"/>'],
  ['rect',   'Rect',   'U', '<rect x="5" y="6" width="14" height="12" rx="1"/>'],
  ['circle', 'Circle', 'O', '<circle cx="12" cy="12" r="7"/>'],
  ['picker', 'Picker', 'I', '<path d="M14 4l6 6-2 2-6-6z"/><path d="M12 8L5 15v4h4l7-7"/>'],
];

function pushUndo() {
  ed.undo.push(new Map(art));
  if (ed.undo.length > 60) ed.undo.shift();
  ed.redo.length = 0;
}
function undo() { if (!ed.undo.length) return toast('Nothing to undo'); ed.redo.push(art); art = ed.undo.pop(); artChanged(); }
function redo() { if (!ed.redo.length) return toast('Nothing to redo'); ed.undo.push(art); art = ed.redo.pop(); artChanged(); }
function artChanged() { $('pixelCount').textContent = `${art.size.toLocaleString()} pixels on the canvas`; }

const inGrid = (x, y) => x >= 0 && x < GW && y >= 0 && y < GH;
function plot(x, y, c) {
  const pts = ed.mirror ? [[x, y], [GW - 1 - x, y]] : [[x, y]];
  for (const [px, py] of pts) {
    if (!inGrid(px, py)) continue;
    if (c) art.set(py * GW + px, c); else art.delete(py * GW + px);
  }
}
function brushAt(x, y, c) {
  const r = (ed.size - 1) / 2, R = Math.ceil(r);
  for (let dy = -R; dy <= R; dy++)
    for (let dx = -R; dx <= R; dx++)
      if (dx * dx + dy * dy <= r * r + 0.5) plot(x + dx, y + dy, c);
}
function lineCells(x0, y0, x1, y1) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1), out = [];
  for (let i = 0; i <= n; i++) out.push([Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n)]);
  return out;
}
function shapeCells(tool, a, b) {
  if (tool === 'line') return lineCells(a[0], a[1], b[0], b[1]);
  const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]);
  if (tool === 'rect') {
    return [...lineCells(x0, y0, x1, y0), ...lineCells(x1, y0, x1, y1), ...lineCells(x1, y1, x0, y1), ...lineCells(x0, y1, x0, y0)];
  }
  // ellipse outline inside the dragged box
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = (x1 - x0) / 2, ry = (y1 - y0) / 2, out = [];
  const steps = Math.max(16, Math.ceil((rx + ry) * 4));
  for (let i = 0; i < steps; i++) {
    const t = i / steps * Math.PI * 2;
    out.push([Math.round(cx + Math.cos(t) * rx), Math.round(cy + Math.sin(t) * ry)]);
  }
  return out;
}
function floodFill(x, y, c) {
  if (!inGrid(x, y)) return;
  const key = k => { const v = art.get(k); return v ? v.join(',') : ''; };
  const target = key(y * GW + x);
  if (target === c.join(',')) return;
  const stack = [[x, y]], seen = new Uint8Array(GW * GH);
  while (stack.length) {
    const [px, py] = stack.pop();
    if (!inGrid(px, py)) continue;
    const k = py * GW + px;
    if (seen[k] || key(k) !== target) continue;
    seen[k] = 1;
    art.set(k, c);
    stack.push([px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]);
  }
}

function editorLayout() {
  const rect = artRect();
  const cell = Math.max(2, Math.floor(Math.min(rect.w * 0.95 / GW, rect.h * 0.94 / GH)));
  const w = cell * GW, h = cell * GH;
  return { cell, w, h, x: Math.round(rect.x + (rect.w - w) / 2), y: Math.round(rect.y + (rect.h - h) / 2) };
}
function cellAt(e) {
  const L = editorLayout();
  return [Math.floor((e.clientX - L.x) / L.cell), Math.floor((e.clientY - L.y) / L.cell)];
}

function renderDraw() {
  const L = editorLayout();
  ctx.fillStyle = themeBg;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = themeBoard;
  ctx.fillRect(L.x, L.y, L.w, L.h);
  for (const [k, c] of art) {
    ctx.fillStyle = `rgb(${c})`;
    ctx.fillRect(L.x + (k % GW) * L.cell, L.y + ((k / GW) | 0) * L.cell, L.cell, L.cell);
  }
  // live preview of a shape being dragged
  if (ed.down && ed.start && ed.hover && ['line', 'rect', 'circle'].includes(ed.tool)) {
    ctx.globalAlpha = 0.75;
    ctx.fillStyle = `rgb(${ed.color})`;
    for (const [x, y] of shapeCells(ed.tool, ed.start, ed.hover)) {
      const pts = ed.mirror ? [[x, y], [GW - 1 - x, y]] : [[x, y]];
      for (const [px, py] of pts) if (inGrid(px, py)) ctx.fillRect(L.x + px * L.cell, L.y + py * L.cell, L.cell, L.cell);
    }
    ctx.globalAlpha = 1;
  }
  if (ed.grid && L.cell >= 5) {
    ctx.strokeStyle = 'rgba(255,255,255,0.045)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= GW; x++) { ctx.moveTo(L.x + x * L.cell + 0.5, L.y); ctx.lineTo(L.x + x * L.cell + 0.5, L.y + L.h); }
    for (let y = 0; y <= GH; y++) { ctx.moveTo(L.x, L.y + y * L.cell + 0.5); ctx.lineTo(L.x + L.w, L.y + y * L.cell + 0.5); }
    ctx.stroke();
  }
  if (ed.mirror) {
    ctx.strokeStyle = 'rgba(241,215,164,0.35)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(L.x + L.w / 2, L.y); ctx.lineTo(L.x + L.w / 2, L.y + L.h); ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.strokeRect(L.x - 0.5, L.y - 0.5, L.w + 1, L.h + 1);
  if (!art.size && !ed.down) {
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.font = '15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Draw here, or pick a template on the left', L.x + L.w / 2, L.y + L.h / 2);
    ctx.textAlign = 'start';
  }
  // brush cursor
  if (ed.hover && mouse.inside && ['pencil', 'eraser'].includes(ed.tool)) {
    const R = Math.ceil((ed.size - 1) / 2);
    ctx.strokeStyle = ed.tool === 'eraser' ? 'rgba(255,139,123,.9)' : 'rgba(255,255,255,.8)';
    ctx.strokeRect(L.x + (ed.hover[0] - R) * L.cell + 0.5, L.y + (ed.hover[1] - R) * L.cell + 0.5, (2 * R + 1) * L.cell - 1, (2 * R + 1) * L.cell - 1);
  }
}

function setColor(c) {
  ed.color = c;
  const hex = '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
  $('colorPick').value = hex; $('colorHex').textContent = hex;
  [...$('swatchList').children].forEach(b => b.classList.toggle('on', b.dataset.hex === hex));
}
function setTool(t) {
  ed.tool = t;
  [...$('toolList').children].forEach(b => b.classList.toggle('on', b.dataset.tool === t));
}
function buildEditorUi() {
  for (const [id, label, key, svg] of TOOLS) {
    const b = document.createElement('button');
    b.dataset.tool = id; b.title = `${label} (${key})`;
    b.innerHTML = `<svg viewBox="0 0 24 24">${svg}</svg>${label}<kbd>${key}</kbd>`;
    b.addEventListener('click', () => setTool(id));
    $('toolList').appendChild(b);
  }
  for (const s of [1, 2, 3, 5, 8]) {
    const b = document.createElement('button');
    b.textContent = s;
    b.addEventListener('click', () => { ed.size = s; [...$('sizeSeg').children].forEach(x => x.classList.toggle('on', x === b)); });
    if (s === ed.size) b.classList.add('on');
    $('sizeSeg').appendChild(b);
  }
  for (const hex of SWATCHES) {
    const b = document.createElement('button');
    b.dataset.hex = hex; b.style.background = hex; b.title = hex;
    b.addEventListener('click', () => { setColor(hexToRgb(hex)); if (ed.tool === 'eraser' || ed.tool === 'picker') setTool('pencil'); });
    $('swatchList').appendChild(b);
  }
  $('colorPick').addEventListener('input', e => setColor(hexToRgb(e.target.value)));
  $('btnUndo').addEventListener('click', undo);
  $('btnRedo').addEventListener('click', redo);
  $('btnMirror').addEventListener('click', () => { ed.mirror = !ed.mirror; $('btnMirror').textContent = 'Mirror: ' + (ed.mirror ? 'on' : 'off'); });
  $('btnGrid').addEventListener('click', () => { ed.grid = !ed.grid; $('btnGrid').textContent = 'Grid: ' + (ed.grid ? 'on' : 'off'); });
  $('btnClearArt').addEventListener('click', () => { if (!art.size) return; pushUndo(); art = new Map(); artChanged(); markActive('drawList', -1); toast('Canvas cleared (Undo brings it back)'); });
  $('btnToAnimate').addEventListener('click', () => setMode('animate'));
  $('btnRunCode').addEventListener('click', () => { if (applyDrawing($('drawCode').value)) markActive('drawList', -1); });
  setTool('pencil');
  setColor(ed.color);
}

canvas.addEventListener('pointerdown', e => {
  if (state.mode !== 'draw' || e.button > 2) return;
  e.preventDefault();
  canvas.setPointerCapture(e.pointerId);
  const [x, y] = cellAt(e);
  const erase = e.button === 2 || ed.tool === 'eraser';
  if (ed.tool === 'picker') {
    const c = art.get(y * GW + x);
    if (c) { setColor(c); setTool('pencil'); toast('Colour picked'); }
    return;
  }
  pushUndo();
  markActive('drawList', -1);
  if (ed.tool === 'fill' && !erase) { floodFill(x, y, ed.color); if (ed.mirror) floodFill(GW - 1 - x, y, ed.color); artChanged(); return; }
  ed.down = true; ed.erase = erase; ed.start = [x, y]; ed.last = [x, y]; ed.hover = [x, y];
  if (ed.tool === 'pencil' || erase) brushAt(x, y, erase ? null : ed.color);
});
canvas.addEventListener('pointermove', e => {
  if (state.mode !== 'draw') return;
  const [x, y] = cellAt(e);
  ed.hover = [x, y];
  if (!ed.down) return;
  if (ed.tool === 'pencil' || ed.erase) {
    for (const [px, py] of lineCells(ed.last[0], ed.last[1], x, y)) brushAt(px, py, ed.erase ? null : ed.color);
    ed.last = [x, y];
  }
});
function endDraw() {
  if (!ed.down) return;
  if (['line', 'rect', 'circle'].includes(ed.tool) && !ed.erase && ed.start && ed.hover) {
    for (const [x, y] of shapeCells(ed.tool, ed.start, ed.hover)) brushAt(x, y, ed.color);
  }
  ed.down = false; ed.start = null;
  artChanged();
}
canvas.addEventListener('pointerup', endDraw);
canvas.addEventListener('pointercancel', endDraw);
canvas.addEventListener('contextmenu', e => { if (state.mode === 'draw') e.preventDefault(); });
