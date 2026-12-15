/* MORPH — Turtle-style drawing language: parser + interpreter with safety limits. */
'use strict';

/* =====================================================================
 * 4. DRAWING LANGUAGE (turtle-style pixel commands)
 * ===================================================================== */
const GW = 120, GH = 80;               // drawing grid size
const MAX_STEPS = 200000;
const COLOR_NAMES = {
  white: '#ffffff', black: '#000000', red: '#e8473f', orange: '#f28c38', yellow: '#f6d55c', gold: '#e9c46a',
  green: '#4caf6a', teal: '#2a9d8f', blue: '#3a7bd5', navy: '#1d3557', purple: '#8e5bd6', pink: '#f4a6c1',
  brown: '#6b4226', gray: '#888888', grey: '#888888', cyan: '#5fd3e6',
};
const DRAW_HELP = {
  COLOR: 'COLOR #ff77aa  or  COLOR pink', MOVE: 'MOVE 5', PAINT: 'PAINT 10', TURN: 'TURN RIGHT  or  TURN 45',
  FACE: 'FACE UP / DOWN / LEFT / RIGHT  or  FACE 30', GOTO: 'GOTO 60 40', BRUSH: 'BRUSH 3', CIRCLE: 'CIRCLE 8',
  SCATTER: 'SCATTER 50 6  (count, radius)', SAVE: 'SAVE', RESTORE: 'RESTORE', REPEAT: 'REPEAT 4 { PAINT 10 TURN RIGHT }',
};

class DrawError extends Error { constructor(line, msg) { super(`Line ${line}: ${msg}`); this.line = line; } }

function parseColor(s) {
  const lower = s.toLowerCase();
  if (COLOR_NAMES[lower]) return hexToRgb(COLOR_NAMES[lower]);
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(s)) return hexToRgb(s);
  return null;
}

function parseDrawing(src) {
  if (src.length > 20000) throw new DrawError(1, 'Program is too long (max 20,000 characters)');
  const toks = [];
  src.split('\n').forEach((line, li) => {
    const code = line.replace(/\/\/.*$/, '');
    const re = /\{|\}|[^\s{}]+/g;
    let m;
    while ((m = re.exec(code))) toks.push({ v: m[0], line: li + 1 });
  });
  let p = 0, depth = 0;
  const lastLine = toks.length ? toks[toks.length - 1].line : 1;
  const isNum = tk => tk && /^-?(\d+\.?\d*|\.\d+)$/.test(tk.v);

  function num(cmd, what, lo, hi) {
    const tk = toks[p];
    if (!isNum(tk)) throw new DrawError(tk ? tk.line : cmd.line, `${cmd.name} needs ${what} — e.g. ${DRAW_HELP[cmd.name]}`);
    p++;
    const v = parseFloat(tk.v);
    if (v < lo || v > hi) throw new DrawError(tk.line, `${cmd.name} ${what} must be between ${lo} and ${hi} (got ${v})`);
    return v;
  }
  function block(inner) {
    const out = [];
    while (p < toks.length) {
      if (toks[p].v === '}') {
        if (!inner) throw new DrawError(toks[p].line, 'Extra "}" — there is no REPEAT block to close');
        p++;
        return out;
      }
      out.push(command());
    }
    if (inner) throw new DrawError(lastLine, 'Missing "}" — a REPEAT block was opened but never closed');
    return out;
  }
  function command() {
    const tk = toks[p++];
    const name = tk.v.toUpperCase(), cmd = { name, line: tk.line };
    switch (name) {
      case 'COLOR': case 'COLOUR': {
        cmd.name = 'COLOR';
        const a = toks[p];
        if (!a || a.v === '{' || a.v === '}') throw new DrawError(tk.line, `COLOR needs a colour — e.g. ${DRAW_HELP.COLOR}`);
        const c = parseColor(a.v);
        if (!c) throw new DrawError(a.line, `"${a.v}" is not a colour. Use a hex code like #ff77aa or a name: ${Object.keys(COLOR_NAMES).slice(0, 8).join(', ')}…`);
        p++;
        return { op: 'color', c, line: tk.line };
      }
      case 'MOVE': return { op: 'move', n: num(cmd, 'a distance', -500, 500), line: tk.line };
      case 'PAINT': {
        const a = toks[p];
        if (a && !isNum(a) && a.v !== '}' && !(a.v.toUpperCase() in DRAW_HELP) && a.v.toUpperCase() !== 'COLOUR')
          throw new DrawError(a.line, `PAINT takes a number of steps, not "${a.v}" — e.g. ${DRAW_HELP.PAINT}`);
        return { op: 'paint', n: isNum(a) ? num(cmd, 'a length', 0, 500) : 1, line: tk.line };
      }
      case 'TURN': {
        const a = toks[p], w = a && a.v.toUpperCase();
        if (w === 'LEFT') { p++; return { op: 'turn', d: -90, line: tk.line }; }
        if (w === 'RIGHT') { p++; return { op: 'turn', d: 90, line: tk.line }; }
        return { op: 'turn', d: num(cmd, 'LEFT, RIGHT or degrees', -3600, 3600), line: tk.line };
      }
      case 'FACE': {
        const a = toks[p], w = a && a.v.toUpperCase();
        const dirs = { RIGHT: 0, DOWN: 90, LEFT: 180, UP: -90 };
        if (w in dirs) { p++; return { op: 'face', d: dirs[w], line: tk.line }; }
        return { op: 'face', d: num(cmd, 'a direction', -3600, 3600), line: tk.line };
      }
      case 'GOTO': return { op: 'goto', x: num(cmd, 'x and y', -1000, 1000), y: num(cmd, 'x and y', -1000, 1000), line: tk.line };
      case 'BRUSH': return { op: 'brush', n: num(cmd, 'a size', 1, 12), line: tk.line };
      case 'CIRCLE': return { op: 'circle', r: num(cmd, 'a radius', 0, 60), line: tk.line };
      case 'SCATTER': return { op: 'scatter', n: num(cmd, 'a count and radius', 1, 3000), r: num(cmd, 'a count and radius', 0, 80), line: tk.line };
      case 'SAVE': return { op: 'save', line: tk.line };
      case 'RESTORE': return { op: 'restore', line: tk.line };
      case 'REPEAT': {
        const n = num(cmd, 'a count', 0, 10000);
        if (!Number.isInteger(n)) throw new DrawError(tk.line, 'REPEAT count must be a whole number');
        const open = toks[p];
        if (!open || open.v !== '{') throw new DrawError(tk.line, `REPEAT needs a block in braces — e.g. ${DRAW_HELP.REPEAT}`);
        p++;
        if (++depth > 20) throw new DrawError(tk.line, 'REPEAT blocks are nested too deeply (max 20)');
        const body = block(true);
        depth--;
        return { op: 'repeat', n, body, line: tk.line };
      }
      case '{': throw new DrawError(tk.line, '"{" must come right after REPEAT n');
      default: {
        const s = suggest(name, Object.keys(DRAW_HELP));
        throw new DrawError(tk.line, `Unknown command "${tk.v}"${s ? ` — did you mean ${s}?` : `. Commands: ${Object.keys(DRAW_HELP).join(', ')}`}`);
      }
    }
  }
  return block(false);
}

function runDrawing(cmds) {
  const grid = new Map();
  const st = { x: GW / 2, y: GH / 2, ang: 0, brush: 1, color: [255, 255, 255] };
  const stack = [];
  let steps = 0, seed = 1337;
  const rng = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const count = (line, k = 1) => {
    steps += k;
    if (steps > MAX_STEPS) throw new DrawError(line, `Stopped after ${MAX_STEPS.toLocaleString()} steps — is a REPEAT too large?`);
  };
  const setCell = (x, y) => {
    const gx = Math.round(x), gy = Math.round(y);
    if (gx >= 0 && gx < GW && gy >= 0 && gy < GH) grid.set(gy * GW + gx, st.color);
  };
  const disk = (cx, cy, r) => {
    const R = Math.ceil(r), x0 = Math.round(cx), y0 = Math.round(cy);
    for (let dy = -R; dy <= R; dy++)
      for (let dx = -R; dx <= R; dx++)
        if (dx * dx + dy * dy <= r * r + 0.5) setCell(x0 + dx, y0 + dy);
  };
  const stamp = () => disk(st.x, st.y, (st.brush - 1) / 2);

  (function run(list) {
    for (const c of list) {
      count(c.line);
      const rad = st.ang * Math.PI / 180;
      switch (c.op) {
        case 'color': st.color = c.c; break;
        case 'move': st.x += Math.cos(rad) * c.n; st.y += Math.sin(rad) * c.n; break;
        case 'paint':
          count(c.line, c.n);
          if (c.n === 1) { stamp(); break; }
          for (let k = 0; k < c.n; k++) { stamp(); st.x += Math.cos(rad); st.y += Math.sin(rad); }
          break;
        case 'turn': st.ang += c.d; break;
        case 'face': st.ang = c.d; break;
        case 'goto': st.x = c.x; st.y = c.y; break;
        case 'brush': st.brush = c.n; break;
        case 'circle': count(c.line, c.r * c.r); disk(st.x, st.y, c.r); break;
        case 'scatter':
          count(c.line, c.n);
          for (let k = 0; k < c.n; k++) {
            const a = rng() * Math.PI * 2, d = Math.sqrt(rng()) * c.r;
            setCell(st.x + Math.cos(a) * d, st.y + Math.sin(a) * d);
          }
          break;
        case 'save':
          if (stack.length >= 100) throw new DrawError(c.line, 'Too many SAVEs without RESTORE (max 100)');
          stack.push({ ...st });
          break;
        case 'restore':
          if (!stack.length) throw new DrawError(c.line, 'RESTORE without a matching SAVE');
          Object.assign(st, stack.pop());
          break;
        case 'repeat': for (let k = 0; k < c.n; k++) run(c.body); break;
      }
    }
  })(cmds);
  return grid;
}
