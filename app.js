(function () {
  const expressionEl = document.getElementById('expression');
  const previewEl = document.getElementById('preview');
  const keypad = document.getElementById('keypad');
  const recentsBtn = document.getElementById('recentsBtn');
  const backspaceBtn = document.getElementById('backspaceBtn');
  const recentsOverlay = document.getElementById('recentsOverlay');
  const recentsCard = document.getElementById('recentsCard');
  const recentsList = document.getElementById('recentsList');
  const clearAllBtn = document.getElementById('clearAllBtn');

  const state = {
    expression: '',
    resultShown: null, // string result when '=' has been pressed and no further edits yet
    isFinal: false,
    recents: [], // array of strings "expr=result"
  };

  function formatNumber(n) {
    if (!isFinite(n)) return '';
    if (Number.isInteger(n)) return String(n);
    // trim floating point noise
    let s = n.toFixed(10).replace(/0+$/, '').replace(/\.$/, '');
    return s;
  }

  function evaluatable(expr) {
    // convert "<number>%" occurrences into "(<number>/100)"
    return expr.replace(/(\d+(?:\.\d+)?)%/g, '($1/100)');
  }

  function tryEvaluate(expr) {
    if (!expr) return null;
    // a bare unsigned number (plain digit entry, no operator/sign/percent/parens
    // applied yet) has nothing to evaluate -> no preview shown
    if (/^\d+(\.\d+)?$/.test(expr.trim())) return null;
    // reject if expression ends with an operator or open paren (incomplete)
    if (/[+\-*/(.]$/.test(expr.trim()) === false && /[+\-*/]$/.test(expr) ) return null;
    if (/[+\-*/.]$/.test(expr)) return null;
    // balanced parens check - unbalanced -> incomplete, no preview
    let depth = 0;
    for (const ch of expr) {
      if (ch === '(') depth++;
      if (ch === ')') depth--;
      if (depth < 0) return null;
    }
    if (depth !== 0) return null;
    const safe = /^[0-9+\-*/().%\s]+$/.test(expr);
    if (!safe) return null;
    try {
      const converted = evaluatable(expr);
      // eslint-disable-next-line no-new-func
      const val = Function('"use strict"; return (' + converted + ')')();
      if (typeof val !== 'number' || !isFinite(val)) return null;
      return formatNumber(val);
    } catch (e) {
      return null;
    }
  }

  function render() {
    expressionEl.textContent = state.expression;
    expressionEl.dataset.state = state.expression ? 'filled' : 'empty';

    if (state.isFinal && state.resultShown !== null) {
      previewEl.textContent = state.resultShown;
      previewEl.classList.add('is-final');
      previewEl.dataset.state = 'final';
    } else {
      const preview = tryEvaluate(state.expression);
      if (preview !== null) {
        previewEl.textContent = preview;
        previewEl.dataset.state = 'preview';
      } else {
        previewEl.textContent = '';
        previewEl.dataset.state = 'blank';
      }
      previewEl.classList.remove('is-final');
    }
    renderRecents();
  }

  function renderRecents() {
    recentsList.innerHTML = '';
    state.recents.forEach((entry, idx) => {
      const row = document.createElement('div');
      row.className = 'recents-row';
      row.dataset.index = String(idx);

      const text = document.createElement('span');
      text.className = 'entry-text';
      text.textContent = entry;

      const del = document.createElement('button');
      del.className = 'delete-btn';
      del.textContent = '×';
      del.addEventListener('click', (e) => {
        e.stopPropagation();
        state.recents.splice(idx, 1);
        render();
      });

      row.appendChild(text);
      row.appendChild(del);
      recentsList.appendChild(row);
    });
  }

  function pressKey(key) {
    // any edit after a final result starts a fresh expression (except C, which
    // is itself a full reset handled below) — a new calculation begins clean.
    if (state.isFinal && key !== 'C') {
      state.isFinal = false;
      state.resultShown = null;
      state.expression = '';
    }

    switch (key) {
      case 'C':
        state.expression = '';
        state.resultShown = null;
        state.isFinal = false;
        break;
      case '=': {
        const result = tryEvaluate(state.expression);
        if (result === null) break;
        const entry = `${state.expression}=${result}`;
        state.recents.unshift(entry);
        state.resultShown = result;
        state.isFinal = true;
        break;
      }
      case '()': {
        const opens = (state.expression.match(/\(/g) || []).length;
        const closes = (state.expression.match(/\)/g) || []).length;
        if (opens > closes) {
          state.expression += ')';
        } else {
          state.expression += '(';
        }
        break;
      }
      case '+/-': {
        // negate the current number being entered (the trailing numeric token)
        const m = state.expression.match(/(-?\d+\.?\d*)$/);
        if (m) {
          const numStr = m[1];
          const start = state.expression.length - numStr.length;
          const before = state.expression.slice(0, start);
          if (numStr.startsWith('-')) {
            state.expression = before + numStr.slice(1);
          } else {
            state.expression = before + '-' + numStr;
          }
        } else {
          state.expression += '-';
        }
        break;
      }
      default:
        state.expression += key;
        break;
    }
    render();
  }

  keypad.addEventListener('click', (e) => {
    const btn = e.target.closest('.key');
    if (!btn) return;
    pressKey(btn.dataset.key);
  });

  backspaceBtn.addEventListener('click', () => {
    if (state.isFinal) {
      state.isFinal = false;
      state.resultShown = null;
    }
    state.expression = state.expression.slice(0, -1);
    render();
  });

  recentsBtn.addEventListener('click', () => {
    recentsOverlay.classList.add('open');
  });

  clearAllBtn.addEventListener('click', () => {
    state.recents = [];
    render();
  });

  recentsOverlay.addEventListener('click', (e) => {
    if (e.target === recentsOverlay) {
      recentsOverlay.classList.remove('open');
    }
  });

  // expose read-only snapshot for evidence capture (no writers, just a getter)
  window.__calcState = function () {
    return {
      expression: state.expression,
      preview: state.isFinal ? null : tryEvaluate(state.expression),
      result: state.isFinal ? state.resultShown : null,
      isFinal: state.isFinal,
      recents: state.recents.slice(),
      recentsOpen: recentsOverlay.classList.contains('open'),
    };
  };

  render();
})();
