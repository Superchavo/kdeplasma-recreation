import { groups, pages, quick, searchPages } from './settings-catalog.js';
import { renderPage, icon } from './settings-pages.js';
import { importWallpaper } from './settings-wallpaper.js';

const fallbackPages = ['display','theme','users','colors','sound','mouse'];
const findPage = id => pages.find(page => page.id === id);
const shellMarkup = () => `<div class="ss-app">
  <aside class="ss-sidebar">
    <div class="ss-searchbar"><label><svg aria-hidden="true"><use href="#i-search"/></svg><input type="search" placeholder="Search…" aria-label="Search settings" autocomplete="off"></label><button class="ss-menu-btn" data-ss-home title="Quick Settings" aria-label="Quick Settings"><img src="assets/breeze/settings/preferences-system.svg" alt=""></button></div>
    <nav class="ss-nav" aria-label="System Settings categories"></nav>
  </aside>
  <section class="ss-main">
    <header class="ss-head"><button data-ss-browse aria-label="Browse settings" title="Browse settings">☰</button><h2>Quick Settings</h2></header>
    <div class="ss-scroll"><div class="ss-content"></div></div>
    <footer class="ss-foot"><button data-ss-reset disabled>↶ &nbsp;Reset</button><span role="status"></span><button data-ss-apply disabled>✓ &nbsp;Apply</button></footer>
  </section>
  <dialog class="ss-confirm"><form method="dialog"><h3>Apply your changes?</h3><p>System Settings has unsaved changes.</p><div><button value="cancel">Cancel</button><button value="discard">Discard</button><button value="apply">Apply</button></div></form></dialog>
</div>`;

function mount(element, shell) {
  const root = element.querySelector('.ss-app');
  const nav = root.querySelector('.ss-nav');
  const search = root.querySelector('[type=search]');
  const content = root.querySelector('.ss-content');
  const status = root.querySelector('[role=status]');
  const reset = root.querySelector('[data-ss-reset]');
  const apply = root.querySelector('[data-ss-apply]');
  const dialog = root.querySelector('dialog');
  let active = quick;
  let subcategory = null;
  let edits = {};
  let counts = {};
  let uploadSequence = 0;
  try { counts = JSON.parse(localStorage.getItem('plasma-settings-visits')) || {}; } catch {}
  const settings = () => ({ ...shell.readPreferences(), ...edits });
  const frequent = () => [...new Set([...Object.keys(counts).filter(id => findPage(id) && id !== 'quick'), ...fallbackPages])].sort((a,b) => (counts[b] || 0) - (counts[a] || 0)).slice(0,6);
  function renderFooter(message = '') {
    const dirty = Object.keys(edits).length > 0;
    reset.disabled = apply.disabled = !dirty;
    status.textContent = message || (dirty ? 'Unapplied changes' : '');
  }
  function showContent() {
    content.innerHTML = renderPage(active.id, settings(), frequent());
    root.querySelector('.ss-head h2').textContent = active.label;
    shell.setTitle(active.label + ' — System Settings');
    renderFooter();
  }
  function navItem(page, label = page.label, category = '') {
    const current = !category && page.id === active.id;
    return '<button class="ss-nav-item" ' + (category ? 'data-ss-category="' + page.id + '"' : 'data-page="' + page.id + '"') + (current ? ' aria-current="page"' : '') + '>' + icon(page) + '<span>' + label + '</span>' + (category ? '<i>›</i>' : '') + '</button>';
  }
  function showNav() {
    if (search.value.trim()) {
      const results = searchPages(search.value);
      nav.innerHTML = '<div class="ss-group">Search results</div>' + (results.length ? results.map(p => navItem(p)).join('') : '<p class="ss-empty">No matching settings</p>');
    } else if (subcategory) {
      nav.innerHTML = '<button class="ss-back" data-ss-back>‹ &nbsp; All Settings</button><div class="ss-group">' + subcategory[0] + '</div>' + subcategory[1].map(p => navItem(p)).join('');
    } else {
      nav.innerHTML = navItem(quick) + groups.map(([name, entries]) => '<div class="ss-group">' + name + '</div>' + entries.map(([cat, children]) => navItem(children[0], cat || children[0].label, cat)).join('')).join('');
    }
  }
  function navigate(id, clearQuery = true, count = true) {
    active = findPage(id === 'desktop' ? 'wallpaper' : id) || quick;
    if (clearQuery) search.value = '';
    subcategory = groups.flatMap(([,entries]) => entries).find(([cat,children]) => cat && children.includes(active)) || null;
    if (count && active !== quick) {
      counts[active.id] = (Number(counts[active.id]) || 0) + 1;
      try { localStorage.setItem('plasma-settings-visits', JSON.stringify(counts)); } catch {}
    }
    root.classList.remove('ss-browsing');
    showNav();
    showContent();
    root.querySelector('.ss-scroll').scrollTop = 0;
  }
  function stage(changes) {
    const saved = shell.readPreferences();
    for (const [key,value] of Object.entries(changes)) {
      if (JSON.stringify(saved[key]) === JSON.stringify(value)) delete edits[key];
      else edits[key] = value;
    }
    renderFooter();
  }
  function save() {
    const patch = edits;
    edits = {};
    shell.writePreferences(patch);
    renderFooter('Settings applied');
  }
  function browse() {
    subcategory = null;
    search.value = '';
    root.classList.add('ss-browsing');
    showNav();
    search.focus();
  }
  root.addEventListener('click', event => {
    const btn = event.target.closest('button');
    if (!btn) return;
    if (btn.dataset.page) navigate(btn.dataset.page, !btn.closest('.ss-nav') || !search.value);
    else if (btn.dataset.ssCategory) {
      navigate(btn.dataset.ssCategory);
      if (subcategory?.[1].length > 1 && element.clientWidth <= 640) root.classList.add('ss-browsing');
    }
    else if (btn.hasAttribute('data-ss-home')) navigate('quick');
    else if (btn.hasAttribute('data-ss-back') || btn.hasAttribute('data-ss-browse')) browse();
    else if (btn.hasAttribute('data-folder-settings')) shell.openFolderSettings();
    else if (btn.dataset.openApp) shell.launch(btn.dataset.openApp,btn.dataset.path);
    else if (btn.hasAttribute('data-ss-reset')) { uploadSequence++; edits = {}; showContent(); }
    else if (btn.hasAttribute('data-ss-apply')) save();
    else if (btn.dataset.choice) {
      stage({[btn.dataset.choice]: btn.dataset.value});
      if (btn.dataset.choice === 'wallpaper') uploadSequence++;
      showContent();
      content.querySelector('[data-choice="' + btn.dataset.choice + '"][aria-pressed="true"]')?.focus({preventScroll:true});
    }
  });
  root.addEventListener('input', event => {
    const input = event.target;
    if (input === search) { subcategory = null; showNav(); return; }
    if (input.type === 'range') {
      stage({[input.dataset.pref]:Number(input.value)});
      const output = input.parentElement.querySelector('output');
      if (output) output.value = input.value + '%';
    }
  });
  root.addEventListener('change', async event => {
    const input = event.target;
    if (input.hasAttribute('data-wall-file')) {
      const file = input.files?.[0];
      if (!file) return;
      const seq = ++uploadSequence;
      renderFooter('Importing image…');
      try {
        const values = await importWallpaper(file);
        if (!root.isConnected || seq !== uploadSequence) return;
        stage(values);
        showContent();
      } catch { if (seq === uploadSequence) renderFooter('Could not read the image. Try a smaller image.'); }
      return;
    }
    const key = input.dataset.pref;
    if (!key || input.type === 'range') return;
    const previous = settings()[key];
    const value = input.type === 'checkbox' ? input.checked : typeof previous === 'boolean' ? input.value === 'true' : typeof previous === 'number' ? Number(input.value) : input.value;
    const changes = { [key]: value };
    if (key === 'cursorTheme') Object.assign(changes, {cursorSprites:{},cursorSpriteNames:{}});
    stage(changes);
    showContent();
    const controls = [...content.querySelectorAll('[data-pref]')];
    controls.find(control => control.dataset.pref === key && (control.type !== 'radio' || control.checked))?.focus({preventScroll:true});
  });
  search.addEventListener('keydown', event => {
    if (event.key === 'Enter') nav.querySelector('[data-page]')?.click();
    if (event.key === 'ArrowDown') { event.preventDefault(); nav.querySelector('button')?.focus(); }
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); if (search.value) { search.value = ''; showNav(); } else root.classList.remove('ss-browsing'); }
  });
  const shortcut = event => {
    if (element.hidden || !element.classList.contains('active-window')) return;
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
      event.preventDefault(); root.classList.add('ss-browsing'); search.focus(); search.select();
    }
  };
  const onNavigate = event => navigate(event.detail);
  const onPreferences = () => { showContent(); };
  window.addEventListener('plasma:preferences', onPreferences);
  element.addEventListener('settings:navigate', onNavigate);
  document.addEventListener('keydown', shortcut);
  shell.setCloseGuard(() => {
    if (!Object.keys(edits).length) return true;
    dialog.returnValue = 'cancel';
    return new Promise(resolve => {
      dialog.addEventListener('close', () => {
        if (dialog.returnValue === 'apply') save();
        resolve(['apply','discard'].includes(dialog.returnValue));
      }, {once:true});
      dialog.showModal();
    });
  });
  navigate(shell.location || 'quick', true, false);
  return () => {
    uploadSequence++;
    window.removeEventListener('plasma:preferences', onPreferences);
    element.removeEventListener('settings:navigate', onNavigate);
    document.removeEventListener('keydown', shortcut);
  };
}

export const systemSettingsApp = { title: 'System Settings', icon: 'assets/breeze/systemsettings.svg', render: shellMarkup, mount };
