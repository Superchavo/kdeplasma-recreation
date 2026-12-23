// Plasma System Monitor (Plasma 6 layout): sidebar pages Overview / Applications / History / Processes.
const ICON = 'assets/kde/breeze-icons/utilities-system-monitor.svg';
const TOTAL_MB = 15.5 * 1024;
const DISK_TOTAL = 237.9, DISK_USED = 48.6;
const SAMPLES = 60;

const SYSTEM = [
  ['systemd', 'root', 1, 0.0, 12.4], ['kthreadd', 'root', 2, 0, 0], ['systemd-journald', 'root', 412, 0.0, 9.8],
  ['systemd-udevd', 'root', 438, 0.0, 4.6], ['NetworkManager', 'root', 702, 0.1, 14.2], ['polkitd', 'polkitd', 711, 0.0, 6.1],
  ['dbus-broker', 'dbus', 715, 0.1, 3.4], ['sddm', 'root', 780, 0.0, 5.2], ['systemd', 'plasma', 1104, 0.0, 9.1],
  ['pipewire', 'plasma', 1122, 0.3, 11.6], ['wireplumber', 'plasma', 1124, 0.1, 18.3], ['pipewire-pulse', 'plasma', 1126, 0.1, 7.9],
  ['kwin_wayland', 'plasma', 1180, 1.4, 168.4], ['plasmashell', 'plasma', 1234, 0.9, 312.7], ['kded6', 'plasma', 1219, 0.1, 54.2],
  ['ksmserver', 'plasma', 1201, 0.0, 22.9], ['xdg-desktop-portal', 'plasma', 1301, 0.0, 9.4], ['xdg-desktop-portal-kde', 'plasma', 1312, 0.0, 38.7],
  ['kactivitymanagerd', 'plasma', 1288, 0.0, 19.6], ['baloo_file', 'plasma', 1340, 0.2, 61.3], ['polkit-kde-authentication-agent-1', 'plasma', 1352, 0.0, 26.1],
  ['org_kde_powerdevil', 'plasma', 1360, 0.0, 21.8], ['kwalletd6', 'plasma', 1376, 0.0, 17.2], ['Xwayland', 'plasma', 1190, 0.1, 64.0]
].map(([name, user, pid, cpu, memoryMB]) => ({ name, user, pid, cpu, memoryMB, system: true }));

const APP_ICONS = {
  browser: 'assets/breeze/internet-web-browser.svg', dolphin: 'assets/breeze/org.kde.dolphin.svg', settings: 'assets/breeze/systemsettings.svg',
  'desktop-settings': 'assets/breeze/systemsettings.svg', konsole: 'assets/kde/applications/org.kde.konsole.svg', kcalc: 'assets/kde/applications/org.kde.kcalc.svg',
  kwrite: 'assets/kwrite/kwrite.svg', kolourpaint: 'assets/kolourpaint/kolourpaint.svg', krita: 'assets/kde/applications/org.kde.krita.svg',
  gcompris: 'assets/kde/applications/org.kde.gcompris.svg', kdenlive: 'assets/kde/applications/org.kde.kdenlive.svg', kmines: 'assets/apps/kmines.png',
  messenger: 'assets/apps/neochat-logo.png', konnect: 'assets/apps/konnect-logo.png', 'system-monitor': ICON
};
const BINARIES = {
  browser: 'firefox', dolphin: 'dolphin', settings: 'systemsettings', 'desktop-settings': 'plasmashell', discover: 'plasma-discover', konsole: 'konsole',
  kcalc: 'kcalc', kwrite: 'kwrite', kolourpaint: 'kolourpaint', krita: 'krita', gcompris: 'gcompris-qt', kdenlive: 'kdenlive', kmines: 'kmines',
  messenger: 'neochat', konnect: 'kdeconnect-app', gwenview: 'gwenview', 'system-monitor': 'plasma-systemmonitor'
};

const PAGES = [
  ['overview', 'Overview', '<svg viewBox="0 0 16 16"><path d="M8 2a7 7 0 0 0-7 7 7 7 0 0 0 1.4 4.2l.8-.6A6 6 0 0 1 2 9a6 6 0 0 1 12 0 6 6 0 0 1-1.2 3.6l.8.6A7 7 0 0 0 15 9a7 7 0 0 0-7-7zm3.3 3.3L7.6 8.2A1 1 0 1 0 8.8 9.4z"/></svg>'],
  ['applications', 'Applications', '<svg viewBox="0 0 16 16"><path d="M2 2h5v5H2zm1 1v3h3V3zm6-1h5v5H9zm1 1v3h3V3zM2 9h5v5H2zm1 1v3h3v-3zm6-1h5v5H9zm1 1v3h3v-3z"/></svg>'],
  ['history', 'History', '<svg viewBox="0 0 16 16"><path d="M1 1h1v13h13v1H1zm13.6 2.3.8.6-4.4 5.9-3-2.4-3.6 4.9-.8-.6 4.2-5.7 3 2.4z"/></svg>'],
  ['processes', 'Processes', '<svg viewBox="0 0 16 16"><path d="M1 2h2v2H1zm4 0h10v2H5zM1 7h2v2H1zm4 0h10v2H5zm-4 5h2v2H1zm4 0h10v2H5z"/></svg>']
];

const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mem = mb => mb >= 1024 ? (mb / 1024).toFixed(1) + ' GiB' : mb >= 1 ? mb.toFixed(1) + ' MiB' : mb > 0 ? Math.round(mb * 1024) + ' KiB' : '';
const rate = kb => kb >= 1024 ? (kb / 1024).toFixed(1) + ' MiB/s' : kb >= 0.1 ? kb.toFixed(1) + ' KiB/s' : '';
const pct = v => v >= 0.05 ? v.toFixed(1) + '%' : '';
const jitter = (v, amt) => Math.max(0, v + (Math.random() - 0.5) * amt);

function ring(value, max, color, big, small) {
  const r = 52, c = 2 * Math.PI * r, f = Math.max(0, Math.min(1, value / max));
  return '<svg class="sm-ring" viewBox="0 0 128 128" role="img" aria-label="' + esc(big + ' ' + small) + '"><circle cx="64" cy="64" r="' + r + '" class="sm-ring-track"/><circle cx="64" cy="64" r="' + r + '" stroke="' + color + '" stroke-dasharray="' + (c * f).toFixed(1) + ' ' + c.toFixed(1) + '" transform="rotate(-90 64 64)" class="sm-ring-fill"/><text x="64" y="62" class="sm-ring-big">' + esc(big) + '</text><text x="64" y="80" class="sm-ring-small">' + esc(small) + '</text></svg>';
}

function lineChart(series, max, unit) {
  const W = 400, H = 120;
  const top = Math.max(max || 0, ...series.flatMap(s => s.data), 0.001);
  const grid = [0.25, 0.5, 0.75].map(g => '<line x1="0" x2="' + W + '" y1="' + (H * g) + '" y2="' + (H * g) + '"/>').join('');
  const lines = series.map(s => {
    const pts = s.data.map((v, i) => (i * W / (SAMPLES - 1)).toFixed(1) + ',' + (H - (v / top) * (H - 4)).toFixed(1)).join(' ');
    return '<polygon points="0,' + H + ' ' + pts + ' ' + W + ',' + H + '" fill="' + s.color + '" opacity=".18"/><polyline points="' + pts + '" stroke="' + s.color + '"/>';
  }).join('');
  return '<div class="sm-chart"><span class="sm-chart-max">' + esc(unit(top)) + '</span><svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none"><g class="sm-grid">' + grid + '</g>' + lines + '</svg></div>' +
    '<div class="sm-legend">' + series.map(s => '<span><i style="background:' + s.color + '"></i>' + esc(s.label) + '<b>' + esc(unit(s.data[s.data.length - 1])) + '</b></span>').join('') + '</div>';
}

export const systemMonitorApp = {
  title: 'System Monitor',
  icon: ICON,
  render: () => '<div class="sysmon" data-page="overview">' +
    '<nav class="sm-sidebar" aria-label="Pages">' + PAGES.map(([id, label, svg]) => '<button type="button" data-sm-page="' + id + '" class="' + (id === 'overview' ? 'is-current' : '') + '">' + svg + '<span>' + label + '</span></button>').join('') +
    '<span class="sm-sidebar-fill"></span><button type="button" data-sm-addpage><svg viewBox="0 0 16 16"><path d="M7 2h2v5h5v2H9v5H7V9H2V7h5z"/></svg><span>Add New Page…</span></button>' +
    '<button type="button" class="sm-hamburger" data-sm-menu aria-label="Show menu" title="Show menu"><svg viewBox="0 0 16 16"><path d="M2 3h12v1H2zm0 4h12v1H2zm0 4h12v1H2z"/></svg></button></nav>' +
    '<section class="sm-page" aria-live="off"><header class="sm-toolbar"><h1 data-sm-title>Overview</h1><span class="sm-tools" data-sm-tools></span></header><div class="sm-body" data-sm-body></div></section>' +
    '<div class="sm-menu" data-sm-popup role="menu" hidden></div></div>',
  mount: (element, shell) => {
    const root = element.querySelector('.sysmon');
    const body = root.querySelector('[data-sm-body]');
    const tools = root.querySelector('[data-sm-tools]');
    const popup = root.querySelector('[data-sm-popup]');
    const caption = element.closest('.app-window')?.querySelector('.window-caption');
    const state = { page: 'overview', search: '', show: 'all', selected: null, sort: { key: 'cpu', dir: -1 }, tree: false };
    const hist = { cpu: [], mem: [], swap: [], down: [], up: [], read: [], write: [] };
    for (const k in hist) hist[k] = Array(SAMPLES).fill(0);
    const live = new Map();
    let snapshot = [];

    function sample() {
      const apps = shell.getSimulatedProcesses().map(p => ({ name: BINARIES[p.application] || p.application, title: p.title, application: p.application, user: 'plasma', pid: p.pid, cpu: p.cpu, memoryMB: p.memoryMB, status: p.status }));
      snapshot = [...SYSTEM, ...apps].map(p => {
        const prev = live.get(p.pid) || {};
        const net = p.application === 'browser' || p.application === 'messenger' || p.name === 'NetworkManager';
        const row = { ...p,
          cpu: p.system ? jitter(p.cpu, p.cpu > 0.5 ? 1.2 : 0.15) : p.cpu,
          memoryMB: p.memoryMB + (prev.drift || 0),
          down: net ? jitter(p.application === 'browser' ? 38 : 2, p.application === 'browser' ? 60 : 3) : 0,
          up: net ? jitter(p.application === 'browser' ? 6 : 0.6, 8) : 0,
          read: Math.random() < 0.25 ? jitter(12, 20) : 0, write: Math.random() < 0.2 ? jitter(6, 10) : 0 };
        live.set(p.pid, { drift: Math.max(-2, Math.min(2, (prev.drift || 0) + (Math.random() - 0.5) * 0.6)) });
        return row;
      });
      const cpu = Math.min(100, snapshot.reduce((a, p) => a + p.cpu, 0) + jitter(2.5, 3));
      const used = 1850 + snapshot.reduce((a, p) => a + p.memoryMB, 0);
      const push = (k, v) => { hist[k].push(v); hist[k].shift(); };
      push('cpu', cpu); push('mem', used); push('swap', 0);
      push('down', snapshot.reduce((a, p) => a + p.down, 0)); push('up', snapshot.reduce((a, p) => a + p.up, 0));
      push('read', snapshot.reduce((a, p) => a + p.read, 0)); push('write', snapshot.reduce((a, p) => a + p.write, 0));
    }
    const last = k => hist[k][SAMPLES - 1];

    function table(rows, cols, kind) {
      const { key, dir } = state.tree && kind === 'procs' ? { key: 'pid', dir: 1 } : state.sort;
      const sorted = [...rows].sort((a, b) => {
        const x = a[key], y = b[key];
        return (typeof x === 'string' ? x.localeCompare(y) : (x || 0) - (y || 0)) * dir;
      });
      return '<div class="sm-table-wrap"><table class="sm-table"><thead><tr>' + cols.map(([k, label, align]) => '<th data-sm-sort="' + k + '" class="' + (align || '') + (key === k ? ' is-sorted' : '') + '">' + label + (key === k ? '<i>' + (dir < 0 ? '▾' : '▴') + '</i>' : '') + '</th>').join('') + '</tr></thead><tbody>' +
        (sorted.length ? sorted.map(p => '<tr data-sm-pid="' + p.pid + '" class="' + (state.selected === p.pid ? 'is-selected' : '') + '">' + cols.map(([k, , align]) => {
          let v;
          if (k === 'name') {
            const icon = p.application ? APP_ICONS[p.application] || ICON : null;
            v = (kind === 'apps' || icon) && icon ? '<img src="' + icon + '" alt="">' + esc(kind === 'apps' ? p.title : p.name) : '<span class="sm-noicon"></span>' + esc(p.name);
          } else if (k === 'cpu') v = pct(p.cpu);
          else if (k === 'memoryMB') v = mem(p.memoryMB);
          else if (['down', 'up', 'read', 'write'].includes(k)) v = rate(p[k]);
          else v = esc(p[k]);
          return '<td class="' + (align || '') + '">' + v + '</td>';
        }).join('') + '</tr>').join('') : '<tr><td class="sm-empty" colspan="' + cols.length + '">No matching ' + (kind === 'apps' ? 'applications' : 'processes') + '</td></tr>') + '</tbody></table></div>';
    }

    function filtered(rows) {
      const q = state.search.trim().toLowerCase();
      return q ? rows.filter(p => (p.name + ' ' + (p.title || '') + ' ' + p.pid).toLowerCase().includes(q)) : rows;
    }
    const appRows = () => snapshot.filter(p => p.application);
    const procRows = () => snapshot.filter(p => state.show === 'all' ? true : state.show === 'system' ? p.user !== 'plasma' : p.user === 'plasma');

    function renderTools() {
      const p = state.page;
      if (p === 'applications' || p === 'processes') {
        const kill = p === 'applications' ? 'End Application' : 'End Process';
        tools.innerHTML = '<label class="sm-search"><svg viewBox="0 0 16 16"><path d="M6.5 1a5.5 5.5 0 0 1 4.4 8.8l4 4-.8.8-4-4A5.5 5.5 0 1 1 6.5 1zm0 1a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9z"/></svg><input type="search" placeholder="Search" aria-label="Search" data-sm-search value="' + esc(state.search) + '"></label>' +
          (p === 'processes' ? '<select class="sm-select" data-sm-show aria-label="Show">' + [['all', 'All Processes'], ['system', 'System Processes'], ['user', 'User Processes'], ['own', 'Own Processes']].map(([v, l]) => '<option value="' + v + '"' + (state.show === v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select>' +
            '<span class="sm-seg"><button type="button" data-sm-view="list" aria-pressed="' + !state.tree + '" title="Display as List"><svg viewBox="0 0 16 16"><path d="M2 3h12v1H2zm0 4h12v1H2zm0 4h12v1H2z"/></svg></button><button type="button" data-sm-view="tree" aria-pressed="' + state.tree + '" title="Display as Tree"><svg viewBox="0 0 16 16"><path d="M2 2h4v3H2zm1 3h1v3h3v1H4v3h3v1H3zm4 2h7v3H7zm0 5h7v3H7z"/></svg></button></span>' : '') +
          '<button type="button" class="sm-button" data-sm-kill disabled><svg viewBox="0 0 16 16"><path d="M8 1a7 7 0 1 1 0 14A7 7 0 0 1 8 1zm0 1a6 6 0 0 0-4.6 9.9l8.5-8.5A6 6 0 0 0 8 2zm4.6 2.1-8.5 8.5A6 6 0 0 0 12.6 4.1z"/></svg>' + kill + '</button>';
      } else tools.innerHTML = '<button type="button" class="sm-button" data-sm-edit><svg viewBox="0 0 16 16"><path d="M11.5 1.5 14.5 4.5 5 14H2v-3zm0 1.4L3 11.4V13h1.6l8.5-8.5z"/></svg>Edit Page</button>';
      syncKill();
    }
    function syncKill() {
      const btn = tools.querySelector('[data-sm-kill]');
      if (!btn) return;
      const row = snapshot.find(p => p.pid === state.selected);
      btn.disabled = !row || !row.application || row.application === 'system-monitor';
    }

    function renderBody() {
      const p = state.page;
      const scrollEl = body.querySelector('.sm-table-wrap');
      const scroll = scrollEl ? scrollEl.scrollTop : 0;
      if (p === 'overview') {
        const used = last('mem'), cpu = last('cpu');
        const top = [...appRows()].sort((a, b) => b.cpu - a.cpu).slice(0, 6);
        body.innerHTML = '<div class="sm-overview">' +
          '<article class="sm-card"><h2>Memory</h2>' + ring(used, TOTAL_MB, 'var(--sm-c1)', mem(used), 'of ' + mem(TOTAL_MB)) + '</article>' +
          '<article class="sm-card"><h2>Disk</h2>' + ring(DISK_USED, DISK_TOTAL, 'var(--sm-c2)', DISK_USED.toFixed(1) + ' GiB', 'of ' + DISK_TOTAL + ' GiB') + '</article>' +
          '<article class="sm-card"><h2>CPU</h2>' + ring(cpu, 100, 'var(--sm-c3)', cpu.toFixed(0) + '%', '8 cores') + '</article>' +
          '<article class="sm-card sm-wide"><h2>Network &amp; System</h2>' + lineChart([{ label: 'Download', color: 'var(--sm-c1)', data: hist.down }, { label: 'Upload', color: 'var(--sm-c4)', data: hist.up }], 8, rate) +
          '<dl class="sm-info"><dt>Hostname</dt><dd>fedora</dd><dt>Operating System</dt><dd>Fedora Linux 41 (KDE Plasma)</dd><dt>KDE Plasma</dt><dd>6.2.4</dd><dt>Kernel</dt><dd>6.12.4-200.fc41.x86_64</dd><dt>Uptime</dt><dd data-sm-uptime>' + uptime() + '</dd></dl></article>' +
          '<article class="sm-card sm-wide sm-apps"><h2>Applications</h2>' + (top.length ? '<table class="sm-mini"><thead><tr><th>Name</th><th class="r">CPU</th><th class="r">Memory</th></tr></thead><tbody>' + top.map(a => '<tr><td><img src="' + (APP_ICONS[a.application] || ICON) + '" alt="">' + esc(a.title) + '</td><td class="r">' + (pct(a.cpu) || '0.0%') + '</td><td class="r">' + mem(a.memoryMB) + '</td></tr>').join('') + '</tbody></table>' : '<p class="sm-empty">No applications running</p>') + '</article></div>';
      } else if (p === 'history') {
        body.innerHTML = '<div class="sm-history">' +
          '<article class="sm-card"><h2>CPU</h2>' + lineChart([{ label: 'Total Usage', color: 'var(--sm-c1)', data: hist.cpu }], 100, v => v.toFixed(0) + '%') + '</article>' +
          '<article class="sm-card"><h2>Memory</h2>' + lineChart([{ label: 'Used Physical Memory', color: 'var(--sm-c2)', data: hist.mem }, { label: 'Used Swap', color: 'var(--sm-c4)', data: hist.swap }], TOTAL_MB, v => mem(v) || '0 B') + '</article>' +
          '<article class="sm-card"><h2>Network</h2>' + lineChart([{ label: 'Download Rate', color: 'var(--sm-c1)', data: hist.down }, { label: 'Upload Rate', color: 'var(--sm-c4)', data: hist.up }], 8, v => rate(v) || '0 B/s') + '</article>' +
          '<article class="sm-card"><h2>Disk</h2>' + lineChart([{ label: 'Read Rate', color: 'var(--sm-c3)', data: hist.read }, { label: 'Write Rate', color: 'var(--sm-c2)', data: hist.write }], 16, v => rate(v) || '0 B/s') + '</article></div>';
      } else if (p === 'applications') {
        body.innerHTML = table(filtered(appRows()), [['name', 'Name'], ['cpu', 'CPU', 'r'], ['memoryMB', 'Memory', 'r'], ['down', 'Download', 'r'], ['up', 'Upload', 'r'], ['read', 'Read', 'r'], ['write', 'Write', 'r']], 'apps');
      } else {
        let rows = filtered(procRows());
        if (state.tree) rows = rows.map(r => ({ ...r, name: (r.pid === 1 || r.pid === 2 ? '' : r.user === 'plasma' && r.name !== 'systemd' ? '      └ ' : '   └ ') + r.name }));
        body.innerHTML = table(rows, [['name', 'Name'], ['user', 'User'], ['pid', 'PID', 'r'], ['cpu', 'CPU', 'r'], ['memoryMB', 'Memory', 'r'], ['read', 'Read', 'r'], ['write', 'Write', 'r']], 'procs');
      }
      const wrap = body.querySelector('.sm-table-wrap');
      if (wrap) wrap.scrollTop = scroll;
      syncKill();
    }
    const started = Date.now() - 3 * 3600e3 - 17 * 60e3;
    function uptime() { const m = Math.floor((Date.now() - started) / 60000); return Math.floor(m / 60) + 'h ' + (m % 60) + 'm'; }

    function go(page) {
      state.page = page; state.selected = null; state.search = '';
      state.sort = { key: 'cpu', dir: -1 };
      root.dataset.page = page;
      root.querySelectorAll('[data-sm-page]').forEach(b => b.classList.toggle('is-current', b.dataset.smPage === page));
      const label = PAGES.find(x => x[0] === page)[1];
      root.querySelector('[data-sm-title]').textContent = label;
      if (caption) caption.textContent = label + ' — System Monitor';
      renderTools(); renderBody();
    }

    function kill() {
      const row = snapshot.find(p => p.pid === state.selected);
      if (!row || !row.application || row.application === 'system-monitor') return;
      shell.terminateSimulatedProcess(row.pid);
      state.selected = null; sample(); renderBody();
    }
    function showMenu(x, y, items) {
      popup.innerHTML = items.map(([label, act, disabled]) => '<button type="button" role="menuitem" data-sm-act="' + act + '"' + (disabled ? ' disabled' : '') + '>' + label + '</button>').join('');
      popup.hidden = false;
      const r = root.getBoundingClientRect();
      popup.style.left = Math.min(x - r.left, r.width - 200) + 'px';
      popup.style.top = Math.min(y - r.top, r.height - popup.offsetHeight - 6) + 'px';
    }

    const onClick = e => {
      const t = e.target;
      const act = t.closest('[data-sm-act]');
      if (act) {
        popup.hidden = true;
        const a = act.dataset.smAct;
        if (a === 'kill') kill();
        else if (a.startsWith('page:')) go(a.slice(5));
        return;
      }
      if (!popup.hidden && !popup.contains(t)) popup.hidden = true;
      const page = t.closest('[data-sm-page]');
      if (page) { go(page.dataset.smPage); return; }
      if (t.closest('[data-sm-menu]')) { const b = t.closest('[data-sm-menu]').getBoundingClientRect(); showMenu(b.left, b.top - 120, [['Configure System Monitor…', 'none', true], ['Keyboard Shortcuts…', 'none', true], ['Report Bug…', 'none', true], ['About System Monitor', 'none', true]]); return; }
      if (t.closest('[data-sm-addpage], [data-sm-edit]')) return;
      const sort = t.closest('[data-sm-sort]');
      if (sort) { const k = sort.dataset.smSort; state.sort = state.sort.key === k ? { key: k, dir: -state.sort.dir } : { key: k, dir: k === 'name' || k === 'user' ? 1 : -1 }; renderBody(); return; }
      const view = t.closest('[data-sm-view]');
      if (view) { state.tree = view.dataset.smView === 'tree'; renderTools(); renderBody(); return; }
      if (t.closest('[data-sm-kill]')) { kill(); return; }
      const row = t.closest('tr[data-sm-pid]');
      if (row) { state.selected = Number(row.dataset.smPid); body.querySelectorAll('tr.is-selected').forEach(r => r.classList.remove('is-selected')); row.classList.add('is-selected'); syncKill(); }
    };
    const onContext = e => {
      const row = e.target.closest('tr[data-sm-pid]');
      if (!row) return;
      e.preventDefault(); e.stopPropagation();
      state.selected = Number(row.dataset.smPid);
      body.querySelectorAll('tr.is-selected').forEach(r => r.classList.remove('is-selected')); row.classList.add('is-selected'); syncKill();
      const p = snapshot.find(x => x.pid === state.selected);
      const can = p && p.application && p.application !== 'system-monitor';
      showMenu(e.clientX, e.clientY, [[state.page === 'applications' ? 'End Application' : 'End Process', 'kill', !can], ['Send Signal', 'none', true], ['Set Priority…', 'none', true]]);
    };
    const onInput = e => {
      if (e.target.matches('[data-sm-search]')) { state.search = e.target.value; renderBody(); }
    };
    const onChange = e => {
      if (e.target.matches('[data-sm-show]')) { state.show = e.target.value; renderBody(); }
    };
    const onKey = e => {
      if (e.key === 'Delete' && !e.target.matches('input')) { kill(); e.preventDefault(); }
      if (e.key === 'Escape' && !popup.hidden) { popup.hidden = true; e.stopPropagation(); }
    };
    root.addEventListener('click', onClick);
    root.addEventListener('contextmenu', onContext);
    root.addEventListener('input', onInput);
    root.addEventListener('change', onChange);
    root.addEventListener('keydown', onKey);
    root.tabIndex = -1;

    for (let i = 0; i < 6; i++) sample();
    go('overview');
    const timer = setInterval(() => {
      if (!element.isConnected) return;
      sample();
      renderBody();
    }, 2000);
    return () => {
      clearInterval(timer);
      root.removeEventListener('click', onClick);
      root.removeEventListener('contextmenu', onContext);
      root.removeEventListener('input', onInput);
      root.removeEventListener('change', onChange);
      root.removeEventListener('keydown', onKey);
    };
  }
};
