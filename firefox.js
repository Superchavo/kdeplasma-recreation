import { FIREFOX_LOGO, esc, icon, button, providers, providerIcon, toolbarMarkup, newTabMarkup, preferencesMarkup } from './firefox-ui.js';
import { createFirefoxWebView } from './firefox-webview.js';

const defaults = { provider: 'Google', theme: 'classic', wallpaper: 'desert', shortcuts: false };
function readSaved(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } }
function save(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} }
export const firefoxApp = { title: 'Firefox', icon: FIREFOX_LOGO, render: () => '<div class="firefox-root"></div>', mount: mountFirefox };

function mountFirefox(win, shell) {
  win.classList.add('firefox-window');
  const root = win.querySelector('.firefox-root');
  const titlebar = win.querySelector('.window-titlebar');
  const prefs = { ...defaults, ...readSaved('plasma.firefox.preferences', {}) };
  if (!providers[prefs.provider]) prefs.provider = 'Google';
  let bookmarks = readSaved('plasma.firefox.bookmarks', []);
  if (!Array.isArray(bookmarks)) bookmarks = [];
  let sequence = 0, activeId, sidebar = false, sideMode = 'tabs', popupName = '', popupTrigger = null, alive = true;
  const tabs = [];
  const historyLog = [];
  const frameTimers = new Set();
  const tabsHost = document.createElement('div');
  tabsHost.className = 'ff-tabstrip';
  tabsHost.innerHTML = '<div class="ff-tabs" role="tablist" aria-label="Browser tabs"></div>' + button('newtab', 'New tab', 'plus') + '<span class="ff-tab-drag-space"></span>' + button('tablist', 'List all tabs', 'chevron');
  titlebar.prepend(tabsHost);
  const windowIcons = { minimize: 'minimize', maximize: 'maximize', close: 'close' };
  titlebar.querySelectorAll('[data-window-action]').forEach(b => { b.innerHTML = icon(windowIcons[b.dataset.windowAction]); });
  root.innerHTML = toolbarMarkup() + '<div class="ff-workspace"><aside class="ff-sidebar" hidden aria-label="Firefox sidebar"></aside><div class="ff-pages"></div></div><section class="ff-popup" hidden></section>';
  const address = root.querySelector('.ff-address');
  const tabList = tabsHost.querySelector('.ff-tabs');
  const pageHost = root.querySelector('.ff-pages');
  const side = root.querySelector('.ff-sidebar');
  const popup = root.querySelector('.ff-popup');
  const active = () => tabs.find(t => t.id === activeId);
  const entry = t => t.history[t.index];
  function shareActivePage() {
    const current = active();
    const url = current && entry(current).url;
    if (url && /^https?:\/\//i.test(url)) shell.shareAction?.({ type: 'browser-navigate', url });
  }
  function onSharedNavigation(event) {
    if (alive && event.detail?.sharedId === shell.sharedId) navigate(event.detail.url, true);
  }
  window.addEventListener('konnect:browser-navigate', onSharedNavigation);
  function hint(text) {
    root.querySelector('.ff-toast')?.remove();
    const el = document.createElement('div'); el.className = 'ff-toast'; el.role = 'status'; el.textContent = text; root.append(el);
    const id = setTimeout(() => { el.remove(); frameTimers.delete(id); }, 2800); frameTimers.add(id);
  }
  function persist() { save('plasma.firefox.preferences', prefs); applyPreferences(); }
  function applyPreferences() {
    root.dataset.theme = prefs.theme;
    win.dataset.firefoxTheme = prefs.theme;
    root.dataset.wallpaper = prefs.wallpaper;
    root.querySelectorAll('.ff-shortcuts').forEach(el => { el.hidden = !prefs.shortcuts; });
    root.querySelectorAll('.ff-home-search').forEach(form => {
      form.firstElementChild.outerHTML = providerIcon(prefs.provider);
      form.querySelector('input').placeholder = 'Search with ' + prefs.provider + ' or enter address';
    });
    const providerButton = root.querySelector('.ff-provider-button');
    providerButton.innerHTML = providerIcon(prefs.provider) + icon('chevron');
    address.placeholder = 'Search with ' + prefs.provider + ' or enter address';
  }
  function renderTabs() {
    tabList.innerHTML = tabs.map(t => '<div class="ff-tab ' + (t.id === activeId ? 'is-active' : '') + '"><button type="button" role="tab" aria-selected="' + (t.id === activeId) + '" tabindex="' + (t.id === activeId ? '0' : '-1') + '" data-ff="select-tab" data-tab="' + t.id + '" title="' + esc(entry(t).title) + '">' + (entry(t).url.startsWith('about:') ? '<img src="' + FIREFOX_LOGO + '" alt="" />' : icon('globe')) + '<span>' + esc(entry(t).title) + '</span></button><button type="button" class="ff-tab-close" data-ff="close-tab" data-tab="' + t.id + '" aria-label="Close ' + esc(entry(t).title) + '">' + icon('close') + '</button></div>').join('');
    const current = active(); if (!current) return;
    const e = entry(current);
    address.value = e.url === 'about:newtab' ? '' : e.url;
    root.querySelector('[data-ff="back"]').disabled = current.index === 0;
    root.querySelector('[data-ff="forward"]').disabled = current.index >= current.history.length - 1;
    const reload = root.querySelector('[data-ff="reload"]');
    reload.innerHTML = icon(current.loading ? 'close' : 'reload');
    reload.setAttribute('aria-label', current.loading ? 'Stop loading' : 'Reload');
    reload.title = current.loading ? 'Stop loading' : 'Reload';
    const bookmark = root.querySelector('[data-ff="bookmark"]');
    bookmark.disabled = e.url.startsWith('about:');
    const marked = bookmarks.some(b => b.url === e.url);
    bookmark.classList.toggle('is-bookmarked', marked);
    bookmark.setAttribute('aria-pressed', String(marked));
    bookmark.title = marked ? 'Remove bookmark' : 'Bookmark this page';
    for (const t of tabs) t.view.hidden = t.id !== activeId;
    shell.setTitle(e.title + ' — Mozilla Firefox');
    if (sidebar) renderSidebar();
  }
  function createTab(url = 'about:newtab', title = 'New Tab', select = true) {
    const t = { id: ++sequence, history: [{ url, title }], index: 0, loading: false, view: document.createElement('div') };
    t.view.className = 'ff-page'; t.view.hidden = true; tabs.push(t); pageHost.append(t.view);
    if (select) activeId = t.id;
    // Background tabs load only when selected.
    if (select) buildPage(t);
    return t;
  }
  function selectTab(id) {
    if (!tabs.some(t => t.id === Number(id))) return;
    activeId = Number(id); const t = active();
    if (!t.view.childElementCount) buildPage(t);
    shareActivePage();
    closePopup(); renderTabs();
    tabList.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  function newTab() {
    closePopup(); createTab(); applyPreferences(); renderTabs(); address.focus();
  }
  function closeTab(id) {
    const i = tabs.findIndex(t => t.id === Number(id)); if (i < 0) return;
    const [t] = tabs.splice(i, 1); t.disposePage?.(); t.view.remove();
    if (!tabs.length) { shell.close(); return; }
    if (t.id === activeId) selectTab(tabs[Math.min(i, tabs.length - 1)].id); else renderTabs();
  }
  function targetFor(value) {
    const v = value.trim();
    if (['about:newtab', 'about:preferences'].includes(v)) return v;
    if (/^https?:\/\//i.test(v)) { try { const u = new URL(v); return u.username || u.password ? null : u.href; } catch { return null; } }
    if (/^[a-z][a-z0-9+.-]*:/i.test(v)) return null;
    if (/^(localhost|(?:[\w-]+\.)+[a-z]{2,})(:\d+)?([/\?#]|$)/i.test(v) && !/\s/.test(v)) return 'https://' + v;
    return providers[prefs.provider] + encodeURIComponent(v);
  }
  function navigate(value, fromShared = false) {
    if (!value.trim()) return;
    const url = targetFor(value); if (!url) { hint('Enter a web address or a search query. Only HTTP and HTTPS pages are supported.'); return; }
    const t = active();
    const title = url === 'about:newtab' ? 'New Tab' : url === 'about:preferences' ? 'Settings' : Object.values(providers).some(p => url.startsWith(p)) ? ({ Google: value + ' - Google Search', DuckDuckGo: value + ' at DuckDuckGo', Bing: value + ' - Search' }[prefs.provider] || value + ' - ' + prefs.provider) : new URL(url).hostname;
    t.history.splice(t.index + 1); t.history.push({ url, title }); t.index++;
    if (!fromShared && !url.startsWith('about:')) shareActivePage();
    if (!url.startsWith('about:')) historyLog.unshift({ url, title });
    buildPage(t); closePopup(); renderTabs();
  }
  function buildPage(t) {
    t.disposePage?.();
    t.disposePage = null;
    t.loading = false;
    const e = entry(t);
    if (e.url === 'about:newtab') t.view.innerHTML = newTabMarkup(prefs.provider);
    else if (e.url === 'about:preferences') t.view.innerHTML = preferencesMarkup(prefs);
    else {
      t.view.innerHTML = '<div class="ff-webview"><div class="ff-embed-notice"><span title="Web pages load through the Firefox proxy and remain inside this window.">Firefox web view · Pages stay in this window</span></div></div>';
      const done = () => { if (!alive) return; t.loading = false; if (activeId === t.id) renderTabs(); };
      t.disposePage = createFirefoxWebView(t.view.querySelector('.ff-webview'), e.url, {
        onLoading: () => { t.loading = true; if (alive && activeId === t.id) renderTabs(); },
        onReady: done,
        onError: done,
        onTitle: title => { e.title = title; },
        onNavigate: url => { if (alive && activeId === t.id) navigate(url); },
        onNotice: text => { if (alive) hint(text); }
      });
    }
    applyPreferences();
  }
  function step(delta) { const t = active(); const i = t.index + delta; if (i < 0 || i >= t.history.length) return; t.index = i; shareActivePage(); buildPage(t); closePopup(); renderTabs(); }
  function reload() {
    const t = active();
    if (t.loading) { t.disposePage?.(); t.disposePage = null; t.view.querySelector('iframe')?.remove(); t.loading = false; hint('Loading stopped. Reload to try again.'); }
    else buildPage(t);
    renderTabs();
  }
  function renderSidebar() {
    side.hidden = !sidebar;
    root.querySelector('[data-ff="sidebar"]').setAttribute('aria-expanded', String(sidebar));
    if (!sidebar) return;
    const list = sideMode === 'tabs' ? tabs.map(t => ({...entry(t), id: t.id})) : sideMode === 'history' ? historyLog : bookmarks;
    side.innerHTML = '<header><strong>' + ({tabs:'Tabs',history:'History',bookmarks:'Bookmarks'}[sideMode]) + '</strong>' + button('sidebar', 'Close sidebar', 'close') + '</header><nav class="ff-side-modes"><button data-ff="side-tabs">Tabs</button><button data-ff="side-history">History</button><button data-ff="side-bookmarks">Bookmarks</button></nav><div class="ff-side-items">' + (list.length ? list.map(e => '<button data-ff="' + (sideMode === 'tabs' ? 'select-tab' : 'visit') + '" ' + (e.id ? 'data-tab="' + e.id + '"' : 'data-url="' + esc(e.url) + '"') + '>' + icon(sideMode === 'bookmarks' ? 'bookmark' : 'globe') + '<span>' + esc(e.title) + '</span></button>').join('') : '<p>' + (sideMode === 'bookmarks' ? 'Save a page using the star in the address bar.' : 'Pages you visit appear here.') + '</p>') + '</div>';
    root.querySelector('[data-ff="sidebar"]').setAttribute('aria-expanded', String(sidebar));
  }
  function closePopup() {
    popup.hidden = true; popupName = '';
    if (popupTrigger) popupTrigger.setAttribute('aria-expanded', 'false');
  }
  const menuRow = (action, label, name, shortcut = '') => '<button data-ff="' + action + '">' + icon(name) + '<span>' + label + '</span><kbd>' + shortcut + '</kbd></button>';
  function openPopup(name, trigger) {
    if (popupName === name) { closePopup(); return; }
    if (trigger?.closest('.ff-popup')) trigger = root.querySelector('.ff-toolbar [data-ff="' + name + '"]') || trigger;
    closePopup(); popupName = name; popupTrigger = trigger;
    trigger?.setAttribute('aria-expanded', 'true');
    popup.className = 'ff-popup ' + (name === 'customize' ? 'ff-custom-panel' : '');
    if (name === 'provider') popup.innerHTML = '<h3>Search engine</h3>' + Object.keys(providers).map(p => '<button data-ff="set-provider" data-provider="' + p + '">' + providerIcon(p) + '<span>' + p + '</span><span>' + (p === prefs.provider ? '✓' : '') + '</span></button>').join('');
    if (name === 'tablist') popup.innerHTML = '<h3>Open tabs</h3>' + tabs.map(t => '<button data-ff="select-tab" data-tab="' + t.id + '"><img src="' + FIREFOX_LOGO + '" alt="" /><span>' + esc(entry(t).title) + '</span></button>').join('');
    if (name === 'vpn') popup.innerHTML = '<h3>Firefox VPN</h3><div class="ff-popup-copy"><strong>Not connected</strong><p>Simulated interface only. This recreation does not encrypt or reroute network traffic.</p></div>';
    if (name === 'profile') popup.innerHTML = '<h3>Firefox Account</h3><div class="ff-popup-copy"><strong>Not signed in</strong><p>Account sign-in and sync are not available inside this recreation.</p><button class="ff-primary-link" data-ff="visit" data-url="https://accounts.firefox.com/">Visit Mozilla Accounts in browser</button></div>';
    if (name === 'extensions') popup.innerHTML = '<h3>Extensions</h3><div class="ff-popup-copy">' + icon('extensions', 'ff-large-icon') + '<strong>No extensions installed</strong><p>Native browser extensions cannot run in this web recreation.</p><button class="ff-primary-link" data-ff="visit" data-url="https://addons.mozilla.org/firefox/">Browse add-ons in browser</button></div>';
    if (name === 'menu') popup.innerHTML = '<h3>Firefox</h3>' + menuRow('newtab', 'New tab', 'plus', 'Ctrl+T') + menuRow('newwindow', 'New window', 'maximize') + '<hr>' + menuRow('side-history', 'History', 'history') + menuRow('side-bookmarks', 'Bookmarks', 'bookmark') + menuRow('extensions', 'Extensions', 'extensions') + '<hr>' + menuRow('settings', 'Settings', 'settings') + menuRow('customize', 'Customize New Tab', 'edit') + '<hr>' + menuRow('closewindow', 'Close window', 'close');
    if (name === 'customize') popup.innerHTML = '<header><h3>New Tab</h3>' + button('dismiss', 'Close customization', 'close') + '</header><h4>Wallpapers</h4><div class="ff-wallpaper-choices">' + ['desert','hills','plain'].map(w => '<button data-ff="wallpaper" data-wallpaper="' + w + '" class="ff-wallpaper-choice ff-wallpaper-' + w + ' ' + (prefs.wallpaper === w ? 'selected' : '') + '" aria-label="' + w + ' wallpaper" aria-pressed="' + (prefs.wallpaper === w) + '"><span>' + ({desert:'Desert',hills:'Hills',plain:'Solid'}[w]) + '</span></button>').join('') + '</div><label class="ff-check-row"><span>Shortcuts</span><input type="checkbox" data-pref="shortcuts" ' + (prefs.shortcuts ? 'checked' : '') + '></label><h4>Appearance</h4><select data-pref="theme"><option value="classic" ' + (prefs.theme === 'classic' ? 'selected' : '') + '>Classic · Dark</option><option value="dusk" ' + (prefs.theme === 'dusk' ? 'selected' : '') + '>Dusk · Dark</option><option value="smoke" ' + (prefs.theme === 'smoke' ? 'selected' : '') + '>Smoke · Dark</option></select>';
    popup.hidden = false;
    const r = root.getBoundingClientRect(), b = trigger?.getBoundingClientRect();
    if (name === 'customize') { popup.style.top = 'auto'; popup.style.bottom = '12px'; popup.style.right = '12px'; popup.style.left = 'auto'; }
    else { popup.style.bottom = 'auto'; popup.style.top = Math.max(4, (b?.bottom || r.top + 40) - r.top + 7) + 'px'; popup.style.left = Math.max(8, Math.min((b?.left || r.left) - r.left, r.width - Math.min(310, r.width - 16) - 8)) + 'px'; popup.style.right = 'auto'; }
    popup.querySelector('button,select,a')?.focus({ preventScroll: true });
  }
  function onClick(event) {
    const b = event.target.closest('[data-ff]'); if (!b || !win.contains(b)) return;
    const action = b.dataset.ff;
    if (['vpn','profile','extensions','menu','provider','tablist','customize'].includes(action)) { openPopup(action, b); return; }
    if (action === 'select-tab') selectTab(b.dataset.tab);
    if (action === 'close-tab') closeTab(b.dataset.tab);
    if (action === 'newtab') newTab();
    if (action === 'back') step(-1);
    if (action === 'forward') step(1);
    if (action === 'reload') reload();
    if (action === 'sidebar') { sidebar = !sidebar; closePopup(); renderSidebar(); }
    if (action.startsWith('side-')) { sideMode = action.slice(5); sidebar = true; closePopup(); renderSidebar(); }
    if (action === 'visit' || action === 'shortcut') navigate(b.dataset.url);
    if (action === 'set-provider') { prefs.provider = b.dataset.provider; persist(); closePopup(); address.focus(); }
    if (action === 'settings') navigate('about:preferences');
    if (action === 'newwindow') { closePopup(); shell.openWindow(); }
    if (action === 'closewindow') shell.close();
    if (action === 'dismiss') { closePopup(); popupTrigger?.focus(); }
    if (action === 'wallpaper') { prefs.wallpaper = b.dataset.wallpaper; persist(); popup.querySelectorAll('[data-wallpaper]').forEach(el => { el.classList.toggle('selected', el === b); el.setAttribute('aria-pressed', String(el === b)); }); }
    if (action === 'bookmark') {
      const e = entry(active()); if (e.url.startsWith('about:')) return;
      const i = bookmarks.findIndex(x => x.url === e.url);
      if (i < 0) bookmarks.push({...e}); else bookmarks.splice(i, 1);
      save('plasma.firefox.bookmarks', bookmarks); renderTabs(); hint(i < 0 ? 'Bookmark saved' : 'Bookmark removed');
    }
    if (action === 'clear-history') { historyLog.length = 0; for (const t of tabs) { t.history = [entry(t)]; t.index = 0; } renderTabs(); hint('Session history cleared'); }
  }
  function onSubmit(event) {
    if (!event.target.matches('.ff-url-form, .ff-home-search')) return;
    event.preventDefault(); const input = event.target.querySelector('input'); navigate(input.value); input.blur();
  }
  function onChange(event) {
    const key = event.target.dataset.pref; if (!key || !Object.hasOwn(defaults, key)) return;
    prefs[key] = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    persist();
  }
  function onKeys(event) {
    if (!win.classList.contains('active-window') || win.hidden) return;
    if (event.key === 'Escape' && !popup.hidden) { event.preventDefault(); closePopup(); popupTrigger?.focus(); return; }
    const ctrl = event.ctrlKey || event.metaKey;
    if (ctrl && ['l','t','w','r','Tab'].includes(event.key.toLowerCase() === 'tab' ? 'Tab' : event.key.toLowerCase())) {
      event.preventDefault(); event.stopImmediatePropagation();
      const k = event.key.toLowerCase();
      if (k === 'l') { address.focus(); address.select(); }
      if (k === 't') newTab();
      if (k === 'w') closeTab(activeId);
      if (k === 'r') reload();
      if (k === 'tab') { const i = tabs.findIndex(t => t.id === activeId); selectTab(tabs[(i + (event.shiftKey ? tabs.length - 1 : 1)) % tabs.length].id); }
    }
    if (event.target.matches('[role="tab"]') && ['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) {
      event.preventDefault(); const i = tabs.findIndex(t => t.id === activeId);
      selectTab(tabs[event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (i + (event.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length].id);
      tabList.querySelector('[aria-selected="true"]')?.focus();
    }
  }
  function outside(event) { if (!popup.hidden && !popup.contains(event.target) && !event.target.closest('[data-ff="' + popupName + '"]')) closePopup(); }
  win.addEventListener('click', onClick);
  root.addEventListener('submit', onSubmit);
  root.addEventListener('change', onChange);
  document.addEventListener('keydown', onKeys, true);
  document.addEventListener('pointerdown', outside);
  createTab(); applyPreferences(); renderTabs();
  return () => { alive = false; window.removeEventListener('konnect:browser-navigate', onSharedNavigation); tabs.forEach(t => t.disposePage?.()); frameTimers.forEach(clearTimeout); document.removeEventListener('keydown', onKeys, true); document.removeEventListener('pointerdown', outside); };
}
