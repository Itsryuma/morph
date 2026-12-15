/* MORPH — Formula language: tokenizer, recursive-descent parser, closure compiler (no eval). */
'use strict';

/* =====================================================================
 * 1. FORMULA LANGUAGE
 *    tokenize -> parse (recursive descent) -> compile to closures.
 *    No eval / new Function: only the grammar below can ever run.
 * ===================================================================== */
const MAX_LEN = 500;
const MAX_DEPTH = 48;

const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
const fract = v => v - Math.floor(v);

function hash2(i, j) {
  let h = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) & 0xffff) / 0xffff;
}
function noise2(x, y) {                               // smooth value noise in [-1, 1]
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return ((a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v) * 2 - 1;
}

// name: [arity, implementation, signature shown in errors]
const FUNCS = {
  sin: [1, Math.sin, 'sin(v)'], cos: [1, Math.cos, 'cos(v)'], tan: [1, Math.tan, 'tan(v)'],
  abs: [1, Math.abs, 'abs(v)'], sqrt: [1, v => Math.sqrt(v > 0 ? v : 0), 'sqrt(v)'],
  floor: [1, Math.floor, 'floor(v)'], ceil: [1, Math.ceil, 'ceil(v)'], fract: [1, fract, 'fract(v)'],
  sign: [1, Math.sign, 'sign(v)'], atan: [1, Math.atan, 'atan(v)'],
  exp: [1, v => Math.exp(v > 50 ? 50 : v), 'exp(v)'], log: [1, v => v > 0 ? Math.log(v) : 0, 'log(v)'],
  min: [2, Math.min, 'min(a, b)'], max: [2, Math.max, 'max(a, b)'], pow: [2, Math.pow, 'pow(a, b)'],
  mod: [2, (a, b) => b === 0 ? 0 : a - b * Math.floor(a / b), 'mod(a, b)'],
  atan2: [2, Math.atan2, 'atan2(y, x)'], noise: [2, noise2, 'noise(x, y)'],
  step: [2, (e, v) => v < e ? 0 : 1, 'step(edge, v)'],
  mix: [3, (a, b, k) => a + (b - a) * k, 'mix(a, b, k)'],
  clamp: [3, (v, lo, hi) => v < lo ? lo : v > hi ? hi : v, 'clamp(v, lo, hi)'],
  smoothstep: [3, (e0, e1, v) => { const k = clamp01((v - e0) / ((e1 - e0) || 1e-9)); return k * k * (3 - 2 * k); }, 'smoothstep(e0, e1, v)'],
};
const VARS = ['x', 'y', 't', 'time', 'r', 'a', 'mx', 'my', 'n', 'pi', 'tau'];

class FormulaError extends Error {
  constructor(msg, pos, len = 1) { super(msg); this.pos = pos; this.len = Math.max(1, len); }
}

function editDistance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);   // swapped letters
    }
  return d[a.length][b.length];
}
function suggest(word, options, maxDist) {
  let best = null, bestD = Infinity;
  const lim = maxDist ?? (word.length <= 3 ? 1 : 2);
  for (const o of options) {
    const d = editDistance(word.toLowerCase(), o.toLowerCase());
    if (d < bestD) { bestD = d; best = o; }
  }
  return bestD <= lim ? best : null;
}

function tokenize(src) {
  const toks = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) { i++; continue; }
    if (/[0-9.]/.test(c)) {
      const m = /^(\d+\.?\d*|\.\d+)/.exec(src.slice(i));
      if (!m) throw new FormulaError(`"${c}" on its own is not a number`, i);
      toks.push({ t: 'num', v: parseFloat(m[1]), pos: i, len: m[1].length, s: m[1] });
      i += m[1].length; continue;
    }
    if (/[A-Za-z_]/.test(c)) {
      const m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(src.slice(i))[0];
      toks.push({ t: 'id', v: m, pos: i, len: m.length, s: m });
      i += m.length; continue;
    }
    if (src.startsWith('**', i)) { toks.push({ t: 'op', v: '^', pos: i, len: 2, s: '**' }); i += 2; continue; }
    if ('+-*/^%(),'.includes(c)) { toks.push({ t: 'op', v: c, pos: i, len: 1, s: c }); i++; continue; }
    throw new FormulaError(`Unexpected character "${c}". Use numbers, names and + - * / ^ % ( ) ,`, i);
  }
  toks.push({ t: 'end', pos: src.length, len: 1, s: 'end' });
  return toks;
}

function parse(src) {
  if (src.length > MAX_LEN) throw new FormulaError(`Formula is too long (max ${MAX_LEN} characters)`, MAX_LEN);
  if (!src.trim()) throw new FormulaError('Formula is empty. Try something like sin(x*5 + t)', 0);
  const toks = tokenize(src);
  let p = 0, depth = 0;
  const peek = () => toks[p], next = () => toks[p++];
  const isOp = v => toks[p].t === 'op' && toks[p].v === v;
  const enter = tk => { if (++depth > MAX_DEPTH) throw new FormulaError('Formula is nested too deeply', tk.pos); };

  function expr() {
    enter(peek());
    let n = term();
    while (isOp('+') || isOp('-')) { const o = next(); n = { k: 'bin', op: o.v, a: n, b: term() }; }
    depth--;
    return n;
  }
  function term() {
    let n = unary();
    while (isOp('*') || isOp('/') || isOp('%')) { const o = next(); n = { k: 'bin', op: o.v, a: n, b: unary() }; }
    return n;
  }
  function unary() {
    if (isOp('-') || isOp('+')) {
      const o = next(); enter(o);
      const a = unary(); depth--;
      return o.v === '-' ? { k: 'neg', a } : a;
    }
    return power();
  }
  function power() {
    const base = primary();
    if (isOp('^')) { const o = next(); enter(o); const ex = unary(); depth--; return { k: 'bin', op: '^', a: base, b: ex }; }
    return base;
  }
  function primary() {
    const tk = peek();
    if (tk.t === 'num') { next(); return { k: 'num', v: tk.v }; }
    if (tk.t === 'id') {
      next();
      const name = tk.v;
      if (isOp('(')) {
        next();
        const def = FUNCS[name];
        if (!def) {
          if (VARS.includes(name)) throw new FormulaError(`"${name}" is a variable, not a function. To multiply, write ${name}*( ... )`, tk.pos, tk.len);
          const s = suggest(name, Object.keys(FUNCS));
          throw new FormulaError(`Unknown function "${name}"${s ? ` — did you mean "${s}"?` : '. Available: ' + Object.keys(FUNCS).join(', ')}`, tk.pos, tk.len);
        }
        const args = [];
        if (!isOp(')')) {
          args.push(expr());
          while (isOp(',')) { next(); args.push(expr()); }
        }
        if (!isOp(')')) {
          const bad = peek();
          throw new FormulaError(bad.t === 'end' ? `Missing ")" to close ${name}(` : `Expected "," or ")" inside ${name}( ... ) but found "${bad.s}"`, bad.pos, bad.len);
        }
        next();
        if (args.length !== def[0])
          throw new FormulaError(`${name} takes ${def[0]} value${def[0] > 1 ? 's' : ''} — ${def[2]} — but got ${args.length}`, tk.pos, tk.len);
        return { k: 'call', f: name, args };
      }
      if (FUNCS[name]) throw new FormulaError(`"${name}" is a function. Give it a value in brackets, like ${FUNCS[name][2]}`, tk.pos, tk.len);
      if (VARS.includes(name)) return { k: 'var', name: name === 'time' ? 't' : name };
      return { k: 'param', name, pos: tk.pos, len: tk.len };
    }
    if (tk.t === 'op' && tk.v === '(') {
      const open = next();
      const e = expr();
      if (!isOp(')')) {
        const bad = peek();
        if (bad.t === 'end') throw new FormulaError('This "(" is never closed — add a ")"', open.pos);
        throw new FormulaError(`Expected ")" but found "${bad.s}"`, bad.pos, bad.len);
      }
      next();
      return e;
    }
    if (tk.t === 'end') throw new FormulaError('The formula ends too early — something is missing at the end', tk.pos);
    if (tk.v === ')') throw new FormulaError('Extra ")" with no matching "("', tk.pos);
    if (tk.v === ',') throw new FormulaError('Commas only separate values inside a function, like max(a, b)', tk.pos);
    throw new FormulaError(`"${tk.s}" needs a value before it`, tk.pos, tk.len);
  }

  const ast = expr();
  const tk = peek();
  if (tk.t !== 'end') {
    if (tk.t === 'num' || tk.t === 'id' || tk.v === '(')
      throw new FormulaError(`Missing operator before "${tk.s}" — did you mean * ? (write 2*x, not 2x)`, tk.pos, tk.len);
    if (tk.v === ')') throw new FormulaError('Extra ")" with no matching "("', tk.pos);
    throw new FormulaError(`Unexpected "${tk.s}"`, tk.pos, tk.len);
  }
  return ast;
}

// Shared evaluation scope (written by renderers before each evaluation)
const S = { x: 0, y: 0, t: 0, r: 0, a: 0, mx: 0, my: 0, n: 0 };
const P = Object.create(null);   // parameter values (auto-sliders)

function compileNode(node) {
  switch (node.k) {
    case 'num': { const v = node.v; return () => v; }
    case 'var':
      switch (node.name) {
        case 'x': return () => S.x;   case 'y': return () => S.y;   case 't': return () => S.t;
        case 'r': return () => S.r;   case 'a': return () => S.a;   case 'n': return () => S.n;
        case 'mx': return () => S.mx; case 'my': return () => S.my;
        case 'pi': return () => Math.PI;
        case 'tau': return () => Math.PI * 2;
      }
      break;
    case 'param': { const nm = node.name; return () => P[nm]; }
    case 'neg': { const A = compileNode(node.a); return () => -A(); }
    case 'bin': {
      const A = compileNode(node.a), B = compileNode(node.b);
      switch (node.op) {
        case '+': return () => A() + B();
        case '-': return () => A() - B();
        case '*': return () => A() * B();
        case '/': return () => { const d = B(); return d === 0 ? 0 : A() / d; };
        case '%': return () => { const d = B(); return d === 0 ? 0 : FUNCS.mod[1](A(), d); };
        case '^': return () => Math.pow(A(), B());
      }
      break;
    }
    case 'call': {
      const f = FUNCS[node.f][1], as = node.args.map(compileNode);
      if (as.length === 1) { const A = as[0]; return () => f(A()); }
      if (as.length === 2) { const A = as[0], B = as[1]; return () => f(A(), B()); }
      const A = as[0], B = as[1], C = as[2]; return () => f(A(), B(), C());
    }
  }
  throw new Error('internal: unknown node');
}

/** Compile source text. Returns { fn, params, warnings } or throws FormulaError. */
function compileFormula(src) {
  const ast = parse(src);
  const params = new Map(), warnings = [];
  (function walk(n) {
    if (n.k === 'param') {
      if (!params.has(n.name)) {
        params.set(n.name, n);
        const s = suggest(n.name, [...VARS, ...Object.keys(FUNCS)], 1);
        if (s) warnings.push(`"${n.name}" became a slider — did you mean "${s}"?`);
      }
    }
    if (n.a) walk(n.a);
    if (n.b) walk(n.b);
    if (n.args) n.args.forEach(walk);
  })(ast);
  const raw = compileNode(ast);
  const fn = () => { const v = raw(); return (v === v && v !== Infinity && v !== -Infinity) ? v : 0; };
  return { fn, params: [...params.keys()], warnings };
}
