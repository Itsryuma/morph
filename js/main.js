/* MORPH — Main animation loop and app start-up. */
'use strict';

/* =====================================================================
 * 9. MAIN LOOP
 * ===================================================================== */
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (state.playing) state.t += dt * state.speed;
  if (fade.k < 1) fade.k = Math.min(1, fade.k + dt / fade.dur);
  $('clock').textContent = 't = ' + state.t.toFixed(2);
  try {
    if (document.body.classList.contains('landing')) { /* static landing page: nothing to animate */ }
    else if (state.mode === 'pattern') { updateMouseVarsPattern(); renderPattern(); }
    else if (state.mode === 'draw') { renderDraw(); renderPreview(); }
    else renderMorph(dt);
  } catch (err) {
    console.error(err);   // never let one bad frame kill the loop
  }
  requestAnimationFrame(frame);
}

/* ---- boot ---- */
PATTERN_PRESETS.forEach((p, i) => presetButton($('presetList'), p, gradCss(PALETTES[p.palette]), () => loadPatternPreset(i)));
DRAW_PRESETS.forEach((d, i) => {
  const b = presetButton($('drawList'), d, templateThumb(d.code), () => loadDrawPreset(i));
  b.querySelector('.sw').classList.add('thumb');
});
MOTION_PRESETS.forEach((m, i) => presetButton($('motionList'), m, 'linear-gradient(135deg,#1b2a3a,#9be7dc)', () => loadMotionPreset(i)));
resize();
buildEditorUi();
renderPalettes();
loadPatternPreset(0);
fade.k = 1;
loadDrawPreset(0);
ed.undo.length = 0;          // the starting template isn't an undo step
setMode('pattern');
document.body.classList.add('landing');   // open on the landing page, live art behind it
requestAnimationFrame(frame);
