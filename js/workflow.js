/* MORPH — Workflow mode: build motion formulas by connecting visual blocks.
   Each chain  Input → × frequency → + time × speed → Function → × amplitude → Output
   generates an ordinary formula, so Workflow and Expression mode always produce the same result. */
'use strict';

const FLOW_INPUTS = [['y', 'Position Y'], ['x', 'Position X'], ['r', 'Distance r'], ['a', 'Angle a'], ['n', 'Random n']];
const FLOW_FUNCS = ['sin', 'cos', 'abs', 'fract', 'sign'];
const flow = {
  dx: { input: 'y', freq: 2.5, speed: 1.6, fn: 'sin', amp: 0.06 },
  dy: { input: 'x', freq: 4, speed: 2.3, fn: 'cos', amp: 0.02 },
};
let flowMode = false;

const flowExpr = f => `${f.amp}*${f.fn}(${f.input}*${f.freq} + t*${f.speed})`;

function applyFlow(out) {
  const e = flowExpr(flow[out]);
  $('f' + out).value = e;
  applyMotion(out, e);
  markActive('motionList', -1);
  const code = $('flowCode');
  if (code) code.innerHTML = '';
  if (code) for (const o of ['dx', 'dy']) {
    const line = document.createElement('div');
    const b = document.createElement('b'); b.textContent = o + ' = ';
    line.append(b, document.createTextNode(flowExpr(flow[o])));
    code.appendChild(line);
  }
}

function flowNode(kind, title, body) {
  const n = document.createElement('div');
  n.className = 'node ' + kind;
  const h = document.createElement('div'); h.className = 'nh'; h.textContent = title;
  const b = document.createElement('div'); b.className = 'nb';
  if (typeof body === 'string') b.textContent = body; else b.appendChild(body);
  n.append(h, b);
  return n;
}
function wire() { const w = document.createElement('span'); w.className = 'wire'; return w; }

function flowSelect(out, key, options) {
  const s = document.createElement('select');
  for (const o of options) {
    const [v, label] = Array.isArray(o) ? o : [o, o];
    const op = document.createElement('option'); op.value = v; op.textContent = label;
    s.appendChild(op);
  }
  s.value = flow[out][key];
  s.addEventListener('change', () => { flow[out][key] = s.value; applyFlow(out); });
  return s;
}
function flowNumber(out, key) {
  const inp = document.createElement('input');
  inp.type = 'number'; inp.step = '0.1'; inp.value = flow[out][key];
  inp.addEventListener('input', () => {
    const v = parseFloat(inp.value);
    const ok = Number.isFinite(v) && Math.abs(v) <= 1000;
    inp.classList.toggle('bad', !ok);
    if (!ok) return;            // keep the last valid value
    flow[out][key] = v;
    applyFlow(out);
  });
  return inp;
}

function buildFlow() {
  const box = $('flowBox');
  box.innerHTML = '';
  for (const out of ['dx', 'dy']) {
    const row = document.createElement('div');
    row.className = 'flowrow';
    row.append(
      flowNode('in', 'INPUT', flowSelect(out, 'input', FLOW_INPUTS)), wire(),
      flowNode('fn', '× FREQUENCY', flowNumber(out, 'freq')), wire(),
      flowNode('in', '+ TIME × SPEED', flowNumber(out, 'speed')), wire(),
      flowNode('fn', 'FUNCTION', flowSelect(out, 'fn', FLOW_FUNCS)), wire(),
      flowNode('fn', '× AMPLITUDE', flowNumber(out, 'amp')), wire(),
      flowNode('out', 'OUTPUT', out === 'dx' ? 'Move X' : 'Move Y'),
    );
    box.appendChild(row);
  }
  const code = document.createElement('div');
  code.className = 'flowcode'; code.id = 'flowCode';
  box.appendChild(code);
}

function setFlowMode(on) {
  flowMode = on;
  $('mExpr').classList.toggle('on', !on);
  $('mFlow').classList.toggle('on', on);
  $('exprBox').hidden = on;
  $('flowBox').hidden = !on;
  if (on) { buildFlow(); applyFlow('dx'); applyFlow('dy'); toast('Workflow mode: connect blocks, no code needed'); }
}
$('mExpr').addEventListener('click', () => setFlowMode(false));
$('mFlow').addEventListener('click', () => setFlowMode(true));
