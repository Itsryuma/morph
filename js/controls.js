/* MORPH — Mutate, buttons, keyboard shortcuts, film grain, resize. */
'use strict';

/* ---- Mutate: nudge every number in the formula ---- */
function mutateText(src) {
  return src.replace(/(?<![A-Za-z_0-9.])(\d+\.?\d*|\.\d+)(?![A-Za-z_0-9])/g, m => {
    const v = parseFloat(m);
    if (v === 0) return m;
    const nv = v * (1 + (Math.random() - 0.5) * 0.7);
    return String(+nv.toFixed(Number.isInteger(v) && v >= 2 ? 1 : 2));
  });
}
function mutate() {
  if (state.mode === 'pattern') {
    const src = mutateText(state.pattern.src);
    const oldLut = LUTS[state.pattern.palette];
    if (Math.random() < 0.35) {
      const names = Object.keys(PALETTES).filter(n => n !== state.pattern.palette);
      state.pattern.palette = names[(Math.random() * names.length) | 0];
      renderPalettes();
    }
    for (const n of state.pattern.params) P[n] = +(P[n] * (1 + (Math.random() - 0.5) * 0.6)).toFixed(2);
    paramKey = '';
    $('formula').value = src;
    applyPatternFormula(src, { morph: true, oldLut });
    markActive('presetList', -1);
  } else {
    const dx = mutateText($('fdx').value), dy = mutateText($('fdy').value);
    $('fdx').value = dx; $('fdy').value = dy;
    applyMotion('dx', dx); applyMotion('dy', dy);
    markActive('motionList', -1);
  }
  toast('Mutated — every constant nudged');
}

/* ---- wiring ---- */
$('formula').addEventListener('input', e => { applyPatternFormula(e.target.value); markActive('presetList', -1); });
$('fdx').addEventListener('input', e => { applyMotion('dx', e.target.value); markActive('motionList', -1); });
$('fdy').addEventListener('input', e => { applyMotion('dy', e.target.value); markActive('motionList', -1); });
document.querySelectorAll('#tabs button').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
document.querySelector('.brand').addEventListener('click', () => { state.mode = 'pattern'; document.body.classList.add('landing'); });
$('ctaStart').addEventListener('click', () => setMode('draw'));
$('ctaExplore').addEventListener('click', () => setMode('pattern'));

function setPlaying(p) { state.playing = p; $('btnPlay').textContent = p ? 'Pause' : 'Play'; }
$('btnPlay').addEventListener('click', () => setPlaying(!state.playing));
$('btnReset').addEventListener('click', () => { state.t = 0; });
$('btnMutate').addEventListener('click', mutate);
const toggleUi = () => document.body.classList.toggle('noui');
$('btnHide').addEventListener('click', toggleUi);
$('showUi').addEventListener('click', toggleUi);
function toggleFull() {
  try {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen().catch(() => toast('Fullscreen not available here'));
  } catch (e) { toast('Fullscreen not available here'); }
}
$('btnFull').addEventListener('click', toggleFull);
$('btnShot').addEventListener('click', () => {
  try {
    const a = document.createElement('a');
    a.download = `morph-${Date.now()}.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
    toast('PNG exported');
  } catch (e) { toast('Export failed'); }
});

window.addEventListener('keydown', e => {
  const tag = (e.target.tagName || '').toLowerCase();
  if (tag === 'textarea' || tag === 'input' || document.body.classList.contains('landing')) return;
  const k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && state.mode === 'draw') {
    if (k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
    else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); redo(); }
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (state.mode === 'draw') {
    const tool = TOOLS.find(t => t[2].toLowerCase() === k);
    if (tool) { setTool(tool[0]); return; }
    if (k === 'm') return;   // mutate is for formulas
  }
  if (k === ' ') { e.preventDefault(); setPlaying(!state.playing); }
  else if (k === 'h') toggleUi();
  else if (k === 'f') toggleFull();
  else if (k === 'm') mutate();
  else if (k === 'r') state.t = 0;
});

/* ---- grain texture (generated, no image files) ---- */
(function makeGrain() {
  const g = document.createElement('canvas'); g.width = g.height = 128;
  const gc = g.getContext('2d'), d = gc.createImageData(128, 128);
  for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  gc.putImageData(d, 0, 0);
  $('grain').style.backgroundImage = `url(${g.toDataURL()})`;
})();

function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
window.addEventListener('resize', resize);
