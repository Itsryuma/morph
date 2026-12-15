/* MORPH — UI helpers: errors, parameters (auto-sliders), presets, palettes, mode switching. */
'use strict';

/* =====================================================================
 * 8. UI
 * ===================================================================== */
const mouse = { x: 0, y: 0, inside: false };
canvas.addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.inside = true; });
canvas.addEventListener('pointerleave', () => { mouse.inside = false; });

function updateMouseVarsPattern() {
  if (!mouse.inside) return;
  S.mx = (mouse.x / W * 2 - 1) * (W / H);
  S.my = 1 - mouse.y / H * 2;
}

let toastTimer = 0;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg; el.style.opacity = 1;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.style.opacity = 0; }, 1600);
}

/** Show an error with the source line and a caret under the problem. */
function showError(el, input, msg, src, pos, len) {
  el.className = 'msg err';
  input.classList.add('bad');
  el.textContent = msg;
  if (src != null && pos != null) {
    const flat = src.replace(/\n/g, ' ');
    const start = Math.max(0, Math.min(pos, flat.length) - 40);
    const snippet = flat.slice(start, start + 80);
    const pre = document.createElement('pre');
    const caret = ' '.repeat(Math.max(0, pos - start)) + '^'.repeat(Math.min(len || 1, 20));
    pre.textContent = snippet + '\n';
    const i = document.createElement('i'); i.textContent = caret; pre.appendChild(i);
    el.appendChild(pre);
  }
}
function showOk(el, input, text, warn) {
  input.classList.remove('bad');
  el.className = 'msg ' + (warn ? 'warn' : 'ok');
  el.textContent = warn || text;
}

/* ---- Pattern formula ---- */
function applyPatternFormula(src, { morph = false, oldLut = null } = {}) {
  const st = state.pattern;
  st.src = src;
  try {
    const c = compileFormula(src);
    c.params.forEach(ensureParam);
    if (morph && st.fn) { fade.fn = st.fn; fade.lut = oldLut; fade.k = 0; }
    st.fn = c.fn; st.params = c.params;
    showOk($('formulaMsg'), $('formula'), '✓ Live — edit anything, the canvas updates as you type.', c.warnings[0]);
    renderParams();
    return true;
  } catch (err) {
    if (!(err instanceof FormulaError)) throw err;
    showError($('formulaMsg'), $('formula'), err.message + '  (showing the last working version)', src, err.pos, err.len);
    return false;
  }
}

/* ---- Morph motion formulas ---- */
function applyMotion(which, src) {
  const m = state.morph, input = $(which === 'dx' ? 'fdx' : 'fdy'), msg = $(which + 'Msg');
  try {
    const c = compileFormula(src);
    c.params.forEach(ensureParam);
    m[which] = c; m[which + 'Params'] = c.params;
    showOk(msg, input, '', c.warnings[0]);
    renderParams();
  } catch (err) {
    if (!(err instanceof FormulaError)) throw err;
    showError(msg, input, err.message, src, err.pos, err.len);
  }
}

/* ---- Drawing program ---- */
/** Run drawing code; on success it replaces the canvas art (undoable). */
function applyDrawing(src) {
  try {
    const grid = runDrawing(parseDrawing(src));
    pushUndo();
    art = grid;
    artChanged();
    showOk($('drawMsg'), $('drawCode'), `✓ ${grid.size.toLocaleString()} pixels drawn. Keep editing with the tools, or press Animate.`);
    return true;
  } catch (err) {
    if (!(err instanceof DrawError)) throw err;
    showError($('drawMsg'), $('drawCode'), err.message + ' (canvas unchanged)');
    return false;
  }
}

/* ---- Parameters panel (auto-sliders) ---- */
let paramKey = '';
function activeParams() {
  if (state.mode === 'pattern') return state.pattern.params;
  return [...new Set([...state.morph.dxParams, ...state.morph.dyParams])];
}
function renderParams() {
  const names = activeParams(), key = state.mode + ':' + names.join(',');
  if (key === paramKey) return;
  paramKey = key;
  const box = $('paramList');
  box.innerHTML = '';
  if (!names.length) {
    box.innerHTML = '<div class="empty">Type any new name in a formula (like <b>freq</b>) and it becomes a slider here.</div>';
    return;
  }
  for (const name of names) {
    const base = PARAM_DEFAULTS[name] ?? 1, v = P[name];
    const max = Math.max(1, Math.abs(base) * 3, Math.abs(v) * 1.5), min = base < 0 || v < 0 ? -max : 0;
    const wrap = document.createElement('div');
    wrap.className = 'slider';
    const label = document.createElement('label');
    const nm = document.createElement('span'); nm.textContent = name;
    const tag = document.createElement('span'); tag.className = 'auto'; tag.textContent = 'auto';
    nm.appendChild(tag);
    const val = document.createElement('b'); val.textContent = (+v).toFixed(2);
    label.append(nm, val);
    const inp = document.createElement('input');
    inp.type = 'range'; inp.min = min; inp.max = max; inp.step = (max - min) / 400; inp.value = v;
    inp.addEventListener('input', () => { P[name] = +inp.value; val.textContent = (+inp.value).toFixed(2); });
    wrap.append(label, inp);
    box.appendChild(wrap);
  }
}

function slider(parent, label, min, max, step, value, fmt, onInput) {
  const wrap = document.createElement('div');
  wrap.className = 'slider';
  const lab = document.createElement('label');
  const name = document.createElement('span'); name.textContent = label;
  const val = document.createElement('b'); val.textContent = fmt(value);
  lab.append(name, val);
  const inp = document.createElement('input');
  Object.assign(inp, { type: 'range', min, max, step, value });
  inp.addEventListener('input', () => { val.textContent = fmt(+inp.value); onInput(+inp.value); });
  wrap.append(lab, inp);
  parent.appendChild(wrap);
}

function renderControls() {
  const box = $('renderControls');
  box.innerHTML = '';
  slider(box, 'Speed', 0, 3, 0.05, state.speed, v => v.toFixed(2) + 'x', v => { state.speed = v; });
  if (state.mode === 'pattern') {
    slider(box, 'Resolution', 80, 320, 10, state.pattern.quality, v => v + ' px', v => { state.pattern.quality = v; });
  } else {
    const m = state.morph;
    slider(box, 'Glow', 0, 1.2, 0.05, m.glow, v => v.toFixed(2), v => { m.glow = v; });
    slider(box, 'Trails', 0, 0.95, 0.05, m.trails, v => v.toFixed(2), v => { m.trails = v; });
    slider(box, 'Particle size', 0.3, 1.4, 0.05, m.size, v => v.toFixed(2), v => { m.size = v; });
    slider(box, 'Mouse force', 0, 3, 0.1, m.force, v => v.toFixed(1), v => { m.force = v; });
  }
}

function renderStyleSeg() {
  const seg = $('styleSeg');
  seg.innerHTML = '';
  const opts = state.mode === 'pattern'
    ? [['field', 'Field'], ['contour', 'Contour'], ['liquid', 'Liquid']]
    : [['pixels', 'Pixels'], ['particles', 'Particles']];
  const cur = state.mode === 'pattern' ? state.pattern.style : state.morph.style;
  for (const [id, label] of opts) {
    const b = document.createElement('button');
    b.textContent = label;
    b.classList.toggle('on', id === cur);
    b.addEventListener('click', () => {
      if (state.mode === 'pattern') state.pattern.style = id; else state.morph.style = id;
      renderStyleSeg();
    });
    seg.appendChild(b);
  }
}

function renderPalettes() {
  const box = $('paletteList');
  box.innerHTML = '';
  for (const name in PALETTES) {
    const b = document.createElement('button');
    b.style.background = gradCss(PALETTES[name]);
    b.textContent = name;
    b.classList.toggle('on', name === state.pattern.palette);
    b.addEventListener('click', () => setPalette(name));
    box.appendChild(b);
  }
}
function setPalette(name) {
  if (name === state.pattern.palette) return;
  fade.lut = LUTS[state.pattern.palette]; fade.fn = null; fade.k = 0;
  state.pattern.palette = name;
  renderPalettes();
}

function presetButton(parent, p, swatch, onClick) {
  const b = document.createElement('button');
  b.className = 'preset';
  const sw = document.createElement('span'); sw.className = 'sw'; sw.style.background = swatch;
  const txt = document.createElement('span');
  txt.textContent = p.name;
  const small = document.createElement('small'); small.textContent = p.sub;
  txt.appendChild(small);
  b.append(sw, txt);
  b.addEventListener('click', onClick);
  parent.appendChild(b);
  return b;
}
function markActive(listId, i) {
  [...$(listId).children].forEach((b, k) => b.classList.toggle('on', k === i));
}

function loadPatternPreset(i) {
  const p = PATTERN_PRESETS[i], st = state.pattern;
  const oldLut = LUTS[st.palette];
  st.preset = i;
  if (p.params) setParamDefaults(p.params);
  st.palette = p.palette;
  st.style = p.style;
  $('formula').value = p.f;
  applyPatternFormula(p.f, { morph: true, oldLut });
  renderPalettes(); renderStyleSeg(); markActive('presetList', i);
}
function loadDrawPreset(i) {
  const d = DRAW_PRESETS[i];
  state.morph.draw = i;
  $('drawCode').value = d.code;
  if (!applyDrawing(d.code)) return;
  markActive('drawList', i);
  const mi = MOTION_PRESETS.findIndex(m => m.name === d.motion);
  if (mi >= 0) loadMotionPreset(mi);
}
function loadMotionPreset(i) {
  const m = MOTION_PRESETS[i];
  state.morph.motion = i;
  if (m.params) setParamDefaults(m.params);
  $('fdx').value = m.dx; $('fdy').value = m.dy;
  applyMotion('dx', m.dx); applyMotion('dy', m.dy);
  markActive('motionList', i);
}

function setMode(mode) {
  state.mode = mode;
  document.body.classList.remove('landing');
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.mode === mode));
  const pat = mode === 'pattern', draw = mode === 'draw', anim = mode === 'animate';
  $('patternLists').hidden = !pat; $('drawTools').hidden = !draw; $('morphLists').hidden = !anim;
  $('patternEditor').hidden = !pat; $('codeEditor').hidden = !draw; $('motionEditor').hidden = !anim;
  $('colorBox').hidden = !draw; $('styleBox').hidden = draw;
  $('paletteBox').hidden = !pat;
  $('btnMutate').hidden = draw;
  if (anim) {   // turn the current drawing into particles, flying in
    buildParticles(art, true);
    lctx.clearRect(0, 0, layer.width, layer.height);
    if (!art.size) toast('Your canvas is empty: draw something first');
  }
  paramKey = '';
  if (!draw) { renderStyleSeg(); renderParams(); renderControls(); }
  if (typeof showHint === 'function') showHint(mode);
}
