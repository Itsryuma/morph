/* MORPH — Colour themes. Each theme swaps the CSS variables and the canvas background live. */
'use strict';

const THEMES = {
  'Hunyadi':  { yellow: '#E09F3E', auburn: '#9E2A2B', slate: '#335C67', vanilla: '#FFF3B0', card: '#fffaf0', bg: '#10232a', deep: '#1f3d45', board: '#0b181c' },
  'Midnight': { yellow: '#F2C14E', auburn: '#D1495B', slate: '#2B2D5C', vanilla: '#ECE8FF', card: '#f7f5ff', bg: '#0e0d22', deep: '#1d1c42', board: '#08081a' },
  'Sakura':   { yellow: '#EFA7BF', auburn: '#B83B5E', slate: '#6A2C70', vanilla: '#FFE6EE', card: '#fff8fa', bg: '#1f1022', deep: '#3a1f3f', board: '#150a18' },
  'Forest':   { yellow: '#D4A72C', auburn: '#8C3B22', slate: '#2D4A3E', vanilla: '#F1EBD8', card: '#fbf8ef', bg: '#0f1f19', deep: '#1f3a30', board: '#0a1611' },
  'Mono':     { yellow: '#E4572E', auburn: '#2B2D42', slate: '#2B2D42', vanilla: '#EDF2F4', card: '#ffffff', bg: '#121318', deep: '#25273a', board: '#0b0c10' },
};
const THEME_KEY = 'morph-theme-v1';
let themeBg = THEMES.Hunyadi.bg, themeBoard = THEMES.Hunyadi.board, themeBgRgb = '16,35,42';

function applyTheme(name) {
  const t = THEMES[name] || THEMES.Hunyadi;
  const root = document.documentElement.style;
  for (const k of ['yellow', 'auburn', 'slate', 'vanilla', 'card', 'bg', 'deep']) root.setProperty('--' + k, t[k]);
  themeBg = t.bg; themeBoard = t.board; themeBgRgb = hexToRgb(t.bg).join(',');
  if (typeof lctx !== 'undefined') lctx.clearRect(0, 0, layer.width, layer.height);   // drop old-colour trails
  document.querySelectorAll('#themeList button').forEach(b => b.classList.toggle('on', b.dataset.theme === name));
  try { localStorage.setItem(THEME_KEY, name); } catch (e) { /* storage unavailable: theme just isn't remembered */ }
}

(function buildThemePicker() {
  const box = $('themeList');
  for (const name in THEMES) {
    const t = THEMES[name], b = document.createElement('button');
    b.dataset.theme = name;
    b.title = name + ' theme';
    b.setAttribute('aria-label', name + ' theme');
    b.style.background = `conic-gradient(${t.yellow} 0 25%, ${t.auburn} 0 50%, ${t.slate} 0 75%, ${t.vanilla} 0)`;
    b.addEventListener('click', () => { applyTheme(name); toast(name + ' theme'); });
    box.appendChild(b);
  }
  let saved = 'Hunyadi';
  try { saved = localStorage.getItem(THEME_KEY) || 'Hunyadi'; } catch (e) { /* ignore */ }
  applyTheme(THEMES[saved] ? saved : 'Hunyadi');
})();
