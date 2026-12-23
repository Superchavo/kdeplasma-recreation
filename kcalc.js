// KCalc — standard mode, laid out after KDE's screenshot at apps.kde.org/kcalc.
const ICON = 'assets/apps/kcalc.svg';

// Each key: [label, input token, extra class]
const KEYS = [
  ['%', '%'], ['÷', '/'], ['×', '*'], ['−', '-'], ['C', 'clear'],
  ['7', '7'], ['8', '8'], ['9', '9'], ['+', '+', 'tall'], ['AC', 'allclear'],
  ['4', '4'], ['5', '5'], ['6', '6'], ['(', '('],
  ['1', '1'], ['2', '2'], ['3', '3'], ['=', '=', 'tall'], [')', ')'],
  ['0', '0', 'wide'], ['.', '.'], ['+/−', 'negate']
];
const SHOW = { '/': '÷', '*': '×', '-': '−' };

// Small recursive-descent parser: + − × ÷, unary minus, %, parentheses.
function evaluate(source) {
  const tokens = source.match(/\d*\.?\d+(?:e[+-]?\d+)?|[-+*/()%]/g) || [];
  let i = 0;
  const peek = () => tokens[i];
  const take = () => tokens[i++];
  function primary() {
    const t = take();
    if (t === '(') { const v = sum(); if (peek() === ')') take(); return v; }
    if (t === '-') return -postfix(primary());
    if (t === '+') return postfix(primary());
    if (t === undefined || !/^[\d.]/.test(t)) throw new Error('syntax');
    return Number(t);
  }
  function postfix(value) { while (peek() === '%') { take(); value /= 100; } return value; }
  function product() {
    let v = postfix(primary());
    while (peek() === '*' || peek() === '/') { const op = take(); const r = postfix(primary()); v = op === '*' ? v * r : v / r; }
    return v;
  }
  function sum() {
    let v = product();
    while (peek() === '+' || peek() === '-') { const op = take(); const r = product(); v = op === '+' ? v + r : v - r; }
    return v;
  }
  const value = sum();
  if (i < tokens.length) throw new Error('syntax');
  return value;
}

function format(value) {
  if (!Number.isFinite(value)) return Number.isNaN(value) ? 'nan' : (value > 0 ? 'inf' : '-inf');
  if (value !== 0 && (Math.abs(value) >= 1e16 || Math.abs(value) < 1e-10)) return value.toExponential(10).replace(/\.?0+e/, 'e');
  return String(Number(value.toPrecision(15)));
}

export const kcalcApp = {
  title: 'KCalc',
  icon: ICON,
  render: () => '<section class="kcalc" tabindex="-1" aria-label="KCalc">'
    + '<div class="kcalc-display" aria-live="polite"><div class="kcalc-input" data-input></div><div class="kcalc-result" data-result></div></div>'
    + '<div class="kcalc-keys">' + KEYS.map(([label, token, extra]) => '<button type="button" class="kcalc-key' + (extra ? ' is-' + extra : '') + '" data-key="' + token + '">' + label + '</button>').join('') + '</div>'
    + '<footer class="kcalc-status"><span>NORM</span></footer></section>',
  mount(element) {
    const root = element.querySelector('.kcalc');
    const inputView = root.querySelector('[data-input]');
    const resultView = root.querySelector('[data-result]');
    let expr = '';
    let result = '';
    let justEvaluated = false;

    const render = () => {
      inputView.textContent = expr.replace(/[/*-]/g, c => SHOW[c]);
      resultView.textContent = result;
      inputView.scrollLeft = inputView.scrollWidth;
    };

    function press(token) {
      if (token === 'allclear') { expr = ''; result = ''; justEvaluated = false; }
      else if (token === 'clear') { expr = ''; justEvaluated = false; }
      else if (token === 'backspace') { expr = expr.slice(0, -1); justEvaluated = false; }
      else if (token === '=') {
        if (!expr) return;
        try { result = format(evaluate(expr)); } catch { result = 'Syntax error'; }
        justEvaluated = true;
      } else if (token === 'negate') {
        const match = expr.match(/(\d*\.?\d+)$/);
        if (match) {
          const start = expr.length - match[1].length;
          const before = expr.slice(0, start);
          expr = /(^|[-+*/(])-$/.test(before) ? before.slice(0, -1) + match[1] : before + '-' + match[1];
        } else if (justEvaluated && result && !/[a-z]/i.test(result)) {
          expr = String(-Number(result));
        }
        justEvaluated = false;
      } else {
        // After "=", an operator continues from the answer; a digit starts fresh.
        if (justEvaluated) {
          expr = /^[-+*/%]$/.test(token) && result && !/[a-z ]/i.test(result) ? result : '';
          justEvaluated = false;
        }
        if (token === '.') {
          const current = expr.match(/[\d.]*$/)[0];
          if (current.includes('.')) return;
          if (!current) token = '0.';
        }
        expr += token;
      }
      render();
    }

    root.addEventListener('click', event => {
      const key = event.target.closest('[data-key]');
      if (key) press(key.dataset.key);
    });
    root.addEventListener('keydown', event => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const k = event.key;
      let token = null;
      if (/^[0-9]$/.test(k) || ['+', '-', '*', '/', '(', ')', '%', '.'].includes(k)) token = k;
      else if (k === ',') token = '.';
      else if (k === 'Enter' || k === '=') token = '=';
      else if (k === 'Backspace') token = 'backspace';
      else if (k === 'Escape') token = 'allclear';
      else if (k === 'Delete') token = 'clear';
      if (!token) return;
      event.preventDefault();
      press(token);
      const button = root.querySelector('[data-key="' + (token === 'backspace' ? 'clear' : token) + '"]');
      if (button) { button.classList.add('is-pressed'); setTimeout(() => button.classList.remove('is-pressed'), 110); }
    });
    // Keep keyboard focus in the calculator, like the real app.
    element.addEventListener('pointerdown', () => requestAnimationFrame(() => root.focus({ preventScroll: true })));
    requestAnimationFrame(() => root.focus({ preventScroll: true }));
    render();
  }
};
