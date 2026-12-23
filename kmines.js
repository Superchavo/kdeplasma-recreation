// KMines — KDE's minesweeper, following games/kmines (Oxygen "Default" theme, KGameDifficulty levels).
const ICON = 'assets/apps/kmines.png';
const TILE = (name) => 'assets/kmines/' + name + '.png';
const LEVELS = { easy: [9, 9, 10], medium: [16, 16, 40], hard: [16, 30, 99] };

export const kminesApp = {
  title: 'KMines',
  icon: ICON,
  render: () => '<section class="kmines" tabindex="-1" aria-label="KMines">'
    + '<div class="km-toolbar"><button type="button" data-km="new"><img src="assets/kmines/mine.png" alt="">New</button><button type="button" data-km="pause" aria-pressed="false"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 3h3v10H4zM9 3h3v10H9z" fill="currentColor"/></svg>Pause</button></div>'
    + '<div class="km-field"><div class="km-board" role="grid"></div><div class="km-popup" hidden></div>'
    + '<div class="km-dialog" role="dialog" aria-label="Game Over" hidden><div class="km-dialog-title">Game Over</div><p>Start a new game?</p><div class="km-dialog-buttons"><button type="button" data-km="new">New Game</button><button type="button" data-km="cancel">Cancel</button></div></div></div>'
    + '<footer class="km-status"><span data-km-mines>Mines: 0/10</span><span data-km-time>Time: 00:00</span><label>Difficulty: <select data-km-level><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select></label></footer>'
    + '</section>',
  mount(element) {
    const root = element.querySelector('.kmines');
    const field = root.querySelector('.km-field');
    const board = root.querySelector('.km-board');
    const popup = root.querySelector('.km-popup');
    const dialog = root.querySelector('.km-dialog');
    const minesLabel = root.querySelector('[data-km-mines]');
    const timeLabel = root.querySelector('[data-km-time]');
    const levelSelect = root.querySelector('[data-km-level]');
    const pauseButton = root.querySelector('[data-km="pause"]');
    let rows, cols, total, cells, first, over, paused, seconds, timer, popupTimer, flagged, unrevealed;

    const at = (r, c) => (r >= 0 && c >= 0 && r < rows && c < cols ? cells[r * cols + c] : null);
    const around = (cell) => {
      const list = [];
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (dr || dc) { const n = at(cell.r + dr, cell.c + dc); if (n) list.push(n); }
      return list;
    };
    const clock = () => {
      const m = Math.floor(seconds / 60), s = seconds % 60;
      timeLabel.textContent = 'Time: ' + (m >= 60 ? Math.floor(m / 60) + ':' : '') + String(m % 60).padStart(2, '0') + ':' + String(s).padStart(2, '0');
    };
    const counter = () => { minesLabel.textContent = 'Mines: ' + flagged + '/' + total; };

    function draw(cell) {
      const el = cell.el;
      let bg = 'cell_up', overlay = '';
      if (cell.open) {
        bg = cell.exploded ? 'explosion' : 'cell_down';
        if (cell.mine) overlay = '<img src="' + TILE('mine') + '" alt="">';
        else if (cell.count) overlay = '<img src="' + TILE(cell.count) + '" alt="">';
        if (cell.wrong) overlay = '<img src="' + TILE('flag') + '" alt=""><img src="' + TILE('error') + '" alt="">';
      } else if (cell.flag) overlay = '<img src="' + TILE('flag') + '" alt="">';
      el.style.backgroundImage = 'url(' + TILE(bg) + ')';
      el.innerHTML = overlay;
      el.setAttribute('aria-label', cell.open ? (cell.mine ? 'Mine' : cell.count ? String(cell.count) : 'Empty') : cell.flag ? 'Flag' : 'Hidden');
    }

    function layout() {
      const w = field.clientWidth - 16, h = field.clientHeight - 16;
      const size = Math.max(14, Math.min(48, Math.floor(Math.min(w / cols, h / rows))));
      board.style.setProperty('--km-cell', size + 'px');
    }

    function newGame() {
      [rows, cols, total] = LEVELS[levelSelect.value];
      first = true; over = false; paused = false; seconds = 0; flagged = 0; unrevealed = rows * cols;
      clearInterval(timer); timer = null;
      popup.hidden = true; dialog.hidden = true;
      board.classList.remove('is-paused');
      pauseButton.setAttribute('aria-pressed', 'false');
      pauseButton.disabled = false;
      board.style.gridTemplateColumns = 'repeat(' + cols + ', var(--km-cell))';
      board.innerHTML = '';
      cells = [];
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const el = document.createElement('div');
        el.className = 'km-cell';
        el.dataset.index = String(cells.length);
        el.setAttribute('role', 'gridcell');
        const cell = { r, c, el, mine: false, open: false, flag: false, count: 0 };
        cells.push(cell);
        board.append(el);
        draw(cell);
      }
      counter(); clock(); layout();
    }

    // Mines go in after the first click, never on or around it (as KMines does).
    function plant(safe) {
      const keepClear = new Set([safe, ...around(safe)]);
      const pool = cells.filter((cell) => !keepClear.has(cell));
      for (let i = 0; i < total; i++) {
        const j = i + Math.floor(Math.random() * (pool.length - i));
        [pool[i], pool[j]] = [pool[j], pool[i]];
        pool[i].mine = true;
      }
      for (const cell of cells) cell.count = around(cell).filter((n) => n.mine).length;
      timer = setInterval(() => { if (!paused && !over) { seconds++; clock(); } }, 1000);
    }

    function message(text) {
      popup.textContent = text;
      popup.hidden = false;
      clearTimeout(popupTimer);
      popupTimer = setTimeout(() => { popup.hidden = true; }, 3000);
    }

    function finish(won) {
      over = true;
      clearInterval(timer);
      pauseButton.disabled = true;
      for (const cell of cells) {
        if (won && cell.mine && !cell.flag) { cell.flag = true; flagged++; }
        if (!won && cell.mine && !cell.flag) cell.open = true;
        if (!won && cell.flag && !cell.mine) { cell.open = true; cell.wrong = true; }
        draw(cell);
      }
      counter();
      message(won ? 'Congratulations! You have won!' : 'You have lost.');
      if (!won) setTimeout(() => { if (over) dialog.hidden = false; }, 600);
    }

    function reveal(cell) {
      if (over || cell.open || cell.flag) return;
      if (first) { first = false; plant(cell); }
      if (cell.mine) { cell.open = true; cell.exploded = true; draw(cell); finish(false); return; }
      const stack = [cell];
      while (stack.length) {
        const next = stack.pop();
        if (next.open || next.flag) continue;
        next.open = true; unrevealed--; draw(next);
        if (!next.count) stack.push(...around(next).filter((n) => !n.open && !n.mine));
      }
      if (unrevealed === total) finish(true);
    }

    function toggleFlag(cell) {
      if (over || cell.open) return;
      cell.flag = !cell.flag;
      flagged += cell.flag ? 1 : -1;
      draw(cell); counter();
    }

    // Clicking a number whose flags are all placed opens its other neighbours.
    function chord(cell) {
      if (over || !cell.open || !cell.count) return;
      const near = around(cell);
      if (near.filter((n) => n.flag).length !== cell.count) return;
      for (const n of near) { reveal(n); if (over) return; }
    }

    const cellFrom = (event) => { const el = event.target.closest('.km-cell'); return el ? cells[Number(el.dataset.index)] : null; };
    let touch = null;
    board.addEventListener('contextmenu', (event) => event.preventDefault());
    board.addEventListener('pointerdown', (event) => {
      const cell = cellFrom(event);
      if (!cell || paused || over) return;
      if (event.pointerType === 'touch') {
        // KMines touch mode: tap flags (or chords a number), long press reveals.
        touch = { cell, long: false, timer: setTimeout(() => { if (touch) { touch.long = true; reveal(cell); } }, 450) };
        return;
      }
      if (event.button === 2) toggleFlag(cell);
      else if (event.button === 1) { event.preventDefault(); chord(cell); }
    });
    board.addEventListener('pointerup', (event) => {
      const cell = cellFrom(event);
      if (touch) {
        clearTimeout(touch.timer);
        const t = touch; touch = null;
        if (!cell || cell !== t.cell || t.long) return;
        if (first) reveal(cell); else if (cell.open) chord(cell); else toggleFlag(cell);
        return;
      }
      if (!cell || event.button !== 0 || paused) return;
      if (cell.open) chord(cell); else reveal(cell);
    });
    board.addEventListener('pointercancel', () => { if (touch) clearTimeout(touch.timer); touch = null; });

    root.addEventListener('click', (event) => {
      const action = event.target.closest('[data-km]')?.dataset.km;
      if (action === 'new') newGame();
      else if (action === 'cancel') dialog.hidden = true;
      else if (action === 'pause' && !over && !first) {
        paused = !paused;
        pauseButton.setAttribute('aria-pressed', String(paused));
        board.classList.toggle('is-paused', paused);
        if (paused) { popup.textContent = 'Game is paused.'; popup.hidden = false; clearTimeout(popupTimer); }
        else popup.hidden = true;
      }
    });
    root.addEventListener('keydown', (event) => {
      if (event.ctrlKey && event.key.toLowerCase() === 'n') { event.preventDefault(); newGame(); }
      else if (event.key === 'p' || event.key === 'P') { event.preventDefault(); pauseButton.click(); }
    });
    levelSelect.addEventListener('change', newGame);
    const resize = new ResizeObserver(layout);
    resize.observe(field);
    newGame();
    return () => { clearInterval(timer); clearTimeout(popupTimer); resize.disconnect(); };
  }
};
