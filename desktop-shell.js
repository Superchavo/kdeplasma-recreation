import { CURSOR_ROLES, CURSOR_THEMES } from './cursor-themes.js';
import { wallpapers as WALLPAPERS, importWallpaper } from './settings-wallpaper.js';
import { defaults, styleDesktop } from './settings-preferences.js';
import { installWindowMotion, logicalWindowRect, freezeWindowFrame, keepWindowOnScreen, placeNewWindow } from './window-motion.js';
import { showKritaSplash } from './krita-splash.js';

const WALLPAPER = 'assets/plasma-wallpaper-5120.png';
const ICONS = {
  home: 'assets/breeze/user-home.svg', trash: 'assets/breeze/user-trash.svg',
  folder: 'assets/breeze/places-folder.svg', settings: 'assets/breeze/systemsettings.svg',
  plasma: 'assets/breeze/plasma-logo-light.svg', browser: 'assets/firefox/logo.svg',
  network: 'assets/breeze/network-wireless-symbolic.svg', audio: 'assets/breeze/audio-volume-symbolic.svg',
  battery: 'assets/breeze/battery-symbolic.svg', clipboard: 'assets/breeze/klipper-symbolic.svg',
  notify: 'assets/breeze/notifications.svg', favorites: 'assets/breeze/category-favorites.svg',
  all: 'assets/breeze/category-all.svg', internet: 'assets/breeze/category-internet.svg'
};
const DEFAULT_SETTINGS = {
  ...defaults, layout: 'folder', wallpaper: 'hanabi', wallpaperType: 'image', wallpaperFit: 'cover',
  solidColor: '#1d99f3', iconSize: 48, labelWidth: 'medium', textLines: 2, sort: 'manual',
  scrollAction: 'virtual-desktop', rightAction: 'menu', middleAction: 'paste', showActivityFiles: true,
  cursorTheme: 'breeze-plasma6', cursorSprites: {}, cursorSpriteNames: {}
};
const escapeHTML = (value) => String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = (value) => JSON.parse(JSON.stringify(value));

export function installDesktopShell({ appDefinitions, appMenuMarkup, setLauncher }) {
  const desktop = document.querySelector('.desktop');
  const desktopIcons = document.querySelector('.desktop-icons');
  const selectionRect = document.createElement('div');
  selectionRect.className = 'desktop-selection-rectangle';
  selectionRect.hidden = true;
  desktop.append(selectionRect);
  const windowLayer = document.querySelector('#window-layer');
  const taskManager = document.querySelector('#task-manager');
  const contextMenu = document.querySelector('#desktop-context');
  const popover = document.querySelector('#shell-popover');
  const dialogLayer = document.querySelector('#shell-dialog-layer');
  const about = document.querySelector('#about-kde');
  const aboutCopy = about.querySelector(".about-copy");
  const originalAboutContent = aboutCopy.innerHTML;
  const windows = new Map();
  let activeId = null;
  let windowSequence = 0;
  let zIndex = 10;
  let settingsTab = 'wallpaper';
  let selectedCursorRole = 'default';
  let appliedDesktopSettings = clone(DEFAULT_SETTINGS);
  let stagedSettings = clone(DEFAULT_SETTINGS);
  let slideshowTimer = 0;
  let selectedItems = new Set();
  let selectionDrag = null;
  let applyingSharedState = false;
  let editMode = false;
  let contextSelectedId = null;
  let popupSource = null;
  let calendarDate = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  let hiddenWindows = [];
  const trayState = { wifi: true, volume: 42, muted: false, brightness: 80, battery: 86, dnd: false, bluetooth: false, nightColor: false, clipboard: '' };

  try {
    const savedSettings = localStorage.getItem('plasma-settings') || sessionStorage.getItem('plasma-settings');
    if (savedSettings) {
      const parsedSettings = JSON.parse(savedSettings);
      appliedDesktopSettings = { ...DEFAULT_SETTINGS, ...parsedSettings };
      if (appliedDesktopSettings.wallpaperUrl && !/^data:image\//.test(appliedDesktopSettings.wallpaperUrl)) {
        delete appliedDesktopSettings.wallpaperUrl;
        delete appliedDesktopSettings.wallpaperName;
      }
      if (!(appliedDesktopSettings.wallpaper === 'custom' && /^data:image\//.test(parsedSettings.wallpaperUrl)) && !WALLPAPERS.some((wallpaper) => wallpaper.id === appliedDesktopSettings.wallpaper)) appliedDesktopSettings.wallpaper = 'hanabi';
      if (parsedSettings.cursorImage && !parsedSettings.cursorSprites?.default) {
        appliedDesktopSettings.cursorSprites = { ...(parsedSettings.cursorSprites || {}), default: parsedSettings.cursorImage };
        appliedDesktopSettings.cursorSpriteNames = { ...(parsedSettings.cursorSpriteNames || {}), default: parsedSettings.cursorName || 'Custom cursor' };
        appliedDesktopSettings.cursorTheme = 'breeze-plasma6';
      }
    }
    if (!localStorage.getItem('plasma-cursor-default-breeze6')) {
      if (savedSettings && appliedDesktopSettings.cursorTheme === 'oxygen-zion') appliedDesktopSettings.cursorTheme = 'breeze-plasma6';
      localStorage.setItem('plasma-cursor-default-breeze6', '1');
    }
  } catch {}
  stagedSettings = clone(appliedDesktopSettings);

  function savedItems() {
    try {
      const data = JSON.parse(sessionStorage.getItem('plasma-desktop-items') || 'null');
      if (Array.isArray(data)) return data.filter((i) => i && typeof i.id === 'string' && typeof i.name === 'string' && typeof i.icon === 'string');
    } catch {}
    return [...desktopIcons.querySelectorAll('.desktop-icon')].map((el) => ({
      id: el.dataset.desktopItem,
      name: el.querySelector('span').textContent,
      icon: el.querySelector('img').getAttribute('src'),
      kind: el.dataset.desktopItem === 'home' ? 'home' : el.dataset.desktopItem === 'trash' ? 'trash' : 'folder',
      location: el.dataset.desktopItem === 'downloads' ? '/home/plasma/Downloads' : el.dataset.desktopItem
    }));
  }
  let desktopItems = savedItems();
  function persistItems() {
    try { sessionStorage.setItem('plasma-desktop-items', JSON.stringify(desktopItems)); } catch {}
  }
  if (!desktopItems.some((item) => item.id === 'downloads')) {
    desktopItems.push({ id: 'downloads', name: 'Downloads', kind: 'folder', icon: ICONS.folder, location: '/home/plasma/Downloads', created: Date.now(), size: 0 });
    persistItems();
  }
  function sortedItems() {
    const items = [...desktopItems];
    if (appliedDesktopSettings.sort === 'name') items.sort((a, b) => a.name.localeCompare(b.name));
    if (appliedDesktopSettings.sort === 'date') items.sort((a, b) => (b.created || 0) - (a.created || 0));
    if (appliedDesktopSettings.sort === 'size') items.sort((a, b) => (a.size || 0) - (b.size || 0));
    return items;
  }
  function renderDesktopItems() {
    desktopIcons.innerHTML = sortedItems().map((item) => '<button class="desktop-icon' + (selectedItems.has(item.id) ? ' selected' : '') + '" data-desktop-item="' + escapeHTML(item.id) + '"' + (item.app ? ' data-desktop-app="' + escapeHTML(item.app) + '"' : '') + ' draggable="true" aria-label="' + escapeHTML(item.name) + '"><img src="' + escapeHTML(item.icon) + '" alt=""><span>' + escapeHTML(item.name) + '</span></button>').join('');
    desktopIcons.classList.toggle('folder-layout', appliedDesktopSettings.layout === 'folder');
    desktopIcons.classList.toggle('desktop-layout', appliedDesktopSettings.layout === 'desktop');
  }
  function applyWallpaper(settings) {
    if (settings.wallpaperType === 'color') {
      desktop.style.backgroundImage = 'none';
      desktop.style.backgroundColor = settings.solidColor || '#1d99f3';
      return;
    }
    const selected = WALLPAPERS.find((wallpaper) => wallpaper.id === settings.wallpaper) || WALLPAPERS[0];
    if (settings.wallpaperUrl && settings.wallpaper === 'custom') {
      desktop.style.backgroundImage = 'url("' + settings.wallpaperUrl + '")';
    } else if (selected.image) {
      desktop.style.backgroundImage = 'url("' + selected.image + '")';
    } else {
      desktop.style.backgroundImage = 'url("' + WALLPAPER + '")';
    }
    const fits = { cover: 'cover', scaled: '100% 100%', keep: 'contain', centered: 'auto', tiled: 'auto' };
    desktop.style.backgroundSize = fits[settings.wallpaperFit] || 'cover';
    desktop.style.backgroundPosition = 'center';
    desktop.style.backgroundRepeat = settings.wallpaperFit === 'tiled' ? 'repeat' : 'no-repeat';
    desktop.style.backgroundColor = '#232629';
  }
  function applyCursorSettings(settings) {
    const theme = CURSOR_THEMES[settings.cursorTheme] || CURSOR_THEMES['breeze-plasma6'];
    const overrides = settings.cursorSprites || {};
    for (const role of CURSOR_ROLES) {
      const custom = overrides[role.id];
      const source = custom || theme.source + (theme.sprites[role.id] || theme.sprites.default);
      const hotspot = custom ? [0, 0] : (theme.hotspots[role.id] || theme.hotspots.default || [0, 0]);
      document.documentElement.style.setProperty('--breeze-cursor-' + role.css, 'url("' + source + '") ' + hotspot[0] + ' ' + hotspot[1]);
    }
  }
  const displayVeil = document.createElement('div');
  displayVeil.className = 'display-adjustment';
  displayVeil.setAttribute('aria-hidden', 'true');
  desktop.append(displayVeil);
  function applySettings(settings) {
    const previousShared = sharedDesktopSettings();
    appliedDesktopSettings = clone(settings);
    desktop.style.setProperty('--desktop-icon-size', (settings.iconSize || 48) + 'px');
    desktop.style.setProperty('--desktop-label-width', settings.labelWidth === 'narrow' ? '72px' : settings.labelWidth === 'wide' ? '136px' : '104px');
    desktop.style.setProperty('--desktop-cell-width', settings.labelWidth === 'narrow' ? '88px' : settings.labelWidth === 'wide' ? '144px' : '112px');
    desktop.style.setProperty('--desktop-text-lines', String(settings.textLines || 2));
    desktop.classList.toggle('layout-folder', settings.layout === 'folder');
    desktop.classList.toggle('layout-desktop', settings.layout === 'desktop');
    applyWallpaper(settings);
    applyCursorSettings(settings);
    desktop.classList.remove('custom-cursor');
    renderDesktopItems();
    for (const key of Object.keys(defaults)) {
      if (Object.hasOwn(trayState, key)) trayState[key] = settings[key];
    }
    styleDesktop(settings);
    if (!settings.wobblyWindows || settings.reducedMotion) for (const state of windows.values()) state.wobble?.reset();
    if (!popover.hidden && popover.dataset.type) popover.innerHTML = popupMarkup(popover.dataset.type);
    window.dispatchEvent(new Event('plasma:preferences'));
    try { localStorage.setItem('plasma-settings', JSON.stringify(settings)); }
    catch { toast('Storage is full. Changes last until this page closes.'); }
    clearInterval(slideshowTimer);
    if (settings.wallpaperType === 'slideshow') {
      let index = WALLPAPERS.findIndex((w) => w.id === settings.wallpaper);
      slideshowTimer = setInterval(() => {
        index = (index + 1) % WALLPAPERS.length;
        const next = { ...appliedDesktopSettings, wallpaper: WALLPAPERS[index].id, wallpaperType: 'image' };
        applyWallpaper(next);
      }, 7000);
    }
    const shared = sharedDesktopSettings(settings);
    if (JSON.stringify(previousShared) !== JSON.stringify(shared)) notifyShared({ type: 'desktop-settings', settings: shared });
  }
  applySettings(appliedDesktopSettings);

  function notifyShared(action) {
    if (applyingSharedState || !action) return;
    window.dispatchEvent(new CustomEvent('konnect:local-action', { detail: action }));
  }
  function shareWindowAction(sharedId, action) {
    const state = sharedStateById(sharedId);
    if (state && action?.type === 'browser-navigate' && typeof action.url === 'string') state.sharedUrl = action.url;
    notifyShared({ ...action, sharedId });
  }
  function sharedDesktopSettings(settings = appliedDesktopSettings) {
    const wallpapers = WALLPAPERS.map((wallpaper) => wallpaper.id);
    return {
      layout: settings.layout === 'desktop' ? 'desktop' : 'folder',
      wallpaper: wallpapers.includes(settings.wallpaper) ? settings.wallpaper : 'hanabi',
      wallpaperType: settings.wallpaperType === 'color' ? 'color' : 'image',
      wallpaperFit: ['cover', 'scaled', 'keep', 'centered', 'tiled'].includes(settings.wallpaperFit) ? settings.wallpaperFit : 'cover',
      solidColor: /^#[0-9a-f]{6}$/i.test(settings.solidColor || '') ? settings.solidColor : '#1d99f3',
      iconSize: Math.max(32, Math.min(88, Number(settings.iconSize) || 48)),
      labelWidth: ['narrow', 'medium', 'wide'].includes(settings.labelWidth) ? settings.labelWidth : 'medium',
      textLines: Math.max(1, Math.min(4, Number(settings.textLines) || 2)),
      sort: ['manual', 'name', 'date', 'size'].includes(settings.sort) ? settings.sort : 'manual',
      cursorTheme: CURSOR_THEMES[settings.cursorTheme] ? settings.cursorTheme : 'breeze-plasma6'
    };
  }
  function applySharedDesktopSettings(settings) {
    if (!settings || typeof settings !== 'object') return;
    const safe = sharedDesktopSettings({ ...DEFAULT_SETTINGS, ...settings });
    applySettings({ ...appliedDesktopSettings, ...safe, wallpaperUrl: '' });
  }
  function readWindowGeometry(element) {
    const rect = logicalWindowRect(element);
    const width = Math.max(1, innerWidth);
    const height = Math.max(1, innerHeight);
    return { left: rect.left / width, top: rect.top / height, width: rect.width / width, height: rect.height / height };
  }
  function applyWindowGeometry(element, geometry) {
    if (!geometry || !['left', 'top', 'width', 'height'].every(key => Number.isFinite(Number(geometry[key])))) return;
    const width = Math.max(1, innerWidth), height = Math.max(1, innerHeight);
    const w = Math.min(1, Math.max(.25, Number(geometry.width)));
    const h = Math.min(1, Math.max(.25, Number(geometry.height)));
    const left = Math.min(1 - w, Math.max(0, Number(geometry.left)));
    const top = Math.min(1 - h, Math.max(0, Number(geometry.top)));
    element.dispatchEvent(new Event('plasma:geometry-reset'));
    element.style.animation = 'none';
    Object.assign(element.style, { transform: 'none', left: Math.round(left * width) + 'px', top: Math.round(top * height) + 'px', width: Math.round(w * width) + 'px', height: Math.round(h * height) + 'px' });
    keepWindowOnScreen(element);
  }
  function sharedWindowRecords() {
    return [...windows.values()].filter(state => state.appName !== 'konnect' && state.appName !== 'desktop-settings').map(state => ({
      sharedId: state.sharedId, appName: state.appName, location: state.location || '', minimized: state.minimized, maximized: state.maximized, focused: activeId === state.id, geometry: readWindowGeometry(state.element), url: state.appName === 'browser' ? state.sharedUrl || '' : ''
    }));
  }
  function syncPinnedIndicators() {
    const appCounts = new Map();
    for (const state of windows.values()) appCounts.set(state.appName, (appCounts.get(state.appName) || 0) + 1);
    document.querySelectorAll('.panel-button.pinned[data-app]').forEach((button) => {
      button.dataset.running = String((appCounts.get(button.dataset.app) || 0) > 0);
    });
    taskManager.querySelectorAll('.task-entry').forEach((task) => {
      task.dataset.multiWindow = String((appCounts.get(task.dataset.application) || 0) > 1);
      // Icons-only task manager: a running app shows on its pinned launcher, not as a second button.
      const onLauncher = Boolean(pinnedLauncher(task.dataset.application));
      task.hidden = onLauncher;
      // Inline style too, so a stale or missing stylesheet can't show a duplicate button.
      task.style.display = onLauncher ? 'none' : '';
    });
    const activeApp = windows.get(activeId)?.appName;
    document.querySelectorAll('.panel-button.pinned[data-app]').forEach((button) => {
      button.classList.toggle('task-active', button.dataset.app === activeApp);
    });
  }
  function pinnedLauncher(appName) {
    return document.querySelector('.panel-button.pinned[data-app="' + appName + '"]');
  }
  // Plasma doesn't leave a focus frame on panel icons clicked with the mouse.
  document.querySelector('.panel')?.addEventListener('mousedown', (event) => {
    if (event.target.closest('.panel-button, .tray-button, .task-entry')) event.preventDefault();
  });
  // Clicking a running pinned launcher activates or minimizes its window, like Plasma's task manager.
  document.addEventListener('click', (event) => {
    const button = event.target.closest?.('.panel-button.pinned[data-app]');
    if (!button) return;
    const appWindows = [...windows.values()].filter((w) => w.appName === button.dataset.app);
    if (!appWindows.length) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const top = appWindows.sort((a, b) => Number(a.element.style.zIndex) - Number(b.element.style.zIndex)).pop();
    if (top.minimized) restoreWindow(top.id);
    else if (activeId === top.id) minimizeWindow(top.id);
    else focusWindow(top.id);
  }, true);
  function animateWindowToTask(state, reverse = false) {
    const element = state.element;
    if (!element.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
    state.motion?.cancel();
    const rect = element.getBoundingClientRect();
    const taskRect = (state.task.hidden ? pinnedLauncher(state.appName) || state.task : state.task).getBoundingClientRect();
    const dx = taskRect.left + taskRect.width / 2 - (rect.left + rect.width / 2);
    const dy = taskRect.top + taskRect.height / 2 - (rect.top + rect.height / 2);
    const base = getComputedStyle(element).transform;
    const collapsed = 'translate(' + dx + 'px,' + dy + 'px) scale(.08) ' + (base === 'none' ? '' : base);
    const frames = reverse
      ? [{ transform: collapsed, opacity: 0 }, { transform: base, opacity: 1 }]
      : [{ transform: base, opacity: 1 }, { transform: collapsed, opacity: 0 }];
    const animation = element.animate(frames, { duration: 180, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'both' });
    state.motion = animation;
    animation.onfinish = () => { animation.cancel(); if (state.motion === animation) state.motion = null; };
    return animation;
  }
  function focusWindow(id) {
    const state = windows.get(id);
    if (!state || state.minimized) return;
    activeId = id;
    state.element.style.zIndex = String(++zIndex);
    for (const [otherId, other] of windows) {
      other.element.classList.toggle('active-window', otherId === id);
      other.task.classList.toggle('task-active', otherId === id);
      other.task.setAttribute('aria-pressed', String(otherId === id));
    }
    syncPinnedIndicators();
    notifyShared({ type: 'window-focus', sharedId: state.sharedId });
  }
  function bringTopVisible() {
    const state = [...windows.values()].filter((w) => !w.minimized).sort((a, b) => Number(a.element.style.zIndex) - Number(b.element.style.zIndex)).pop();
    if (state) focusWindow(state.id); else { activeId = null; for (const w of windows.values()) w.task.classList.remove('task-active'); syncPinnedIndicators(); }
  }
  function closeWindow(id, force = false) {
    const state = windows.get(id);
    if (!state) return;
    state.cancelDrag?.();
    if (!force && !state.beforeClose && !state.closing && state.element.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      state.closing = true;
      const base = getComputedStyle(state.element).transform;
      const animation = state.element.animate([{ opacity: 1, transform: base }, { opacity: 0, transform: base === 'none' ? 'scale(.94)' : base + ' scale(.94)' }], { duration: 150, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'both' });
      animation.onfinish = () => closeWindow(id, true);
      return;
    }
    if (!force && state.beforeClose) {
      if (state.closePending) return;
      state.closePending = true;
      Promise.resolve(state.beforeClose()).then(ok => { state.closePending = false; if (ok) closeWindow(id, true); }).catch(() => { state.closePending = false; });
      return;
    }
    notifyShared({ type: 'window-close', sharedId: state.sharedId });
    state.motion?.cancel();
    state.motionCleanup?.();
    state.cleanup?.();
    state.element.remove();
    state.task.remove();
    windows.delete(id);
    syncPinnedIndicators();
    if (activeId === id) bringTopVisible();
  }
  function minimizeWindow(id) {
    const state = windows.get(id);
    if (!state || state.minimized) return;
    state.cancelDrag?.();
    const animation = animateWindowToTask(state);
    state.minimized = true;
    state.task.classList.add('task-minimized');
    notifyShared({ type: 'window-minimize', sharedId: state.sharedId });
    if (activeId === id) bringTopVisible();
    syncPinnedIndicators();
    if (animation) animation.onfinish = () => { animation.cancel(); if (state.motion === animation) state.motion = null; if (state.minimized) state.element.hidden = true; };
    else state.element.hidden = true;
  }
  function restoreWindow(id) {
    const state = windows.get(id);
    if (!state) return;
    state.minimized = false;
    state.element.hidden = false;
    keepWindowOnScreen(state.element);
    state.task.classList.remove('task-minimized');
    notifyShared({ type: 'window-restore', sharedId: state.sharedId });
    focusWindow(id);
    animateWindowToTask(state, true);
  }
  function toggleMaximize(id) {
    const state = windows.get(id);
    if (!state) return;
    state.cancelDrag?.();
    state.motion?.cancel();
    if (!state.maximized) {
      freezeWindowFrame(state.element);
      const { left, top, width, height } = state.element.style;
      state.savedRect = { left, top, width, height };
    }
    state.maximized = !state.maximized;
    state.element.classList.toggle('is-maximized', state.maximized);
    const button = state.element.querySelector('[data-window-action="maximize"]');
    button.setAttribute('aria-label', state.maximized ? 'Restore' : 'Maximize');
    button.title = state.maximized ? 'Restore' : 'Maximize';
    notifyShared({ type: 'window-maximize', sharedId: state.sharedId, maximized: state.maximized });
    if (!state.maximized && state.savedRect) {
      Object.assign(state.element.style, { left: state.savedRect.left, top: state.savedRect.top, width: state.savedRect.width, height: state.savedRect.height, transform: 'none' });
      keepWindowOnScreen(state.element);
    }
    focusWindow(id);
  }
  function open(appName, location, sharedOptions = {}) {
    const app = appDefinitions[appName];
    if (!app) return null;
    if (appName === 'settings' && !sharedOptions.remote) {
      const existing = [...windows.values()].find(w => w.appName === 'settings');
      if (existing) {
        restoreWindow(existing.id);
        focusWindow(existing.id);
        if (location) existing.element.dispatchEvent(new CustomEvent('settings:navigate', { detail: location }));
        return existing.id;
      }
    }
    if (appName === 'messenger') {
      const existing = [...windows.values()].find((w) => w.appName === appName);
      if (existing) { if (sharedOptions.sharedId) existing.sharedId = sharedOptions.sharedId; restoreWindow(existing.id); focusWindow(existing.id); return existing.id; }
    }
    if (appName === 'desktop-settings') {
      const existing = [...windows.values()].find((w) => w.appName === appName);
      if (existing) { if (sharedOptions.sharedId) existing.sharedId = sharedOptions.sharedId; restoreWindow(existing.id); focusWindow(existing.id); return existing.id; }
      stagedSettings = clone(appliedDesktopSettings);
      settingsTab = 'wallpaper';
    }
    const id = 'plasma-window-' + (++windowSequence);
    const element = document.createElement('section');
    element.className = 'app-window';
    element.dataset.application = appName;
    element.setAttribute('aria-label', app.title);
    element.dataset.windowId = id;
    const width = appName === 'gwenview' ? 980 : appName === 'kmines' ? 520 : appName === 'kcalc' ? 360 : appName === 'kolourpaint' ? 1000 : appName === 'krita' ? 1160 : appName === 'gcompris' ? 1040 : appName === 'kdenlive' ? 1180 : appName === 'system-monitor' ? 1000 : appName === 'kwrite' ? 900 : appName === 'browser' ? 1180 : appName === 'discover' ? 1000 : appName === 'settings' ? 1050 : appName === 'desktop-settings' ? 780 : 760;
    const height = appName === 'gwenview' ? 660 : appName === 'kmines' ? 560 : appName === 'kcalc' ? 470 : appName === 'kolourpaint' ? 790 : appName === 'krita' ? 790 : appName === 'gcompris' ? 700 : appName === 'kdenlive' ? 760 : appName === 'system-monitor' ? 660 : appName === 'kwrite' ? 710 : appName === 'browser' ? 740 : appName === 'discover' ? 700 : appName === 'settings' ? 680 : appName === 'desktop-settings' ? 550 : 500;
    element.style.width = 'min(' + width + 'px, calc(100vw - 24px))';
    element.style.height = 'min(' + height + 'px, calc(100vh - 68px))';
    const offset = appName === 'settings' ? 0 : (windowSequence % 5) * 26;
    element.style.left = 'calc(50% + ' + ((appName === 'browser' || appName === 'kolourpaint' || appName === 'krita') ? 0 : offset) + 'px)';
    element.style.top = 'calc(47% + ' + ((appName === 'browser' || appName === 'kolourpaint' || appName === 'krita') ? 0 : offset) + 'px)';
    element.style.transform = 'translate(-50%, -50%)';
    element.innerHTML = '<header class="window-titlebar" data-window-drag><img src="' + escapeHTML(app.icon) + '" alt=""><span class="window-caption">' + escapeHTML(app.title) + '</span><span class="window-spacer"></span><button class="window-control" data-window-action="minimize" aria-label="Minimize" title="Minimize">−</button><button class="window-control" data-window-action="maximize" aria-label="Maximize" title="Maximize">□</button><button class="window-control close-control" data-window-action="close" aria-label="Close" title="Close">×</button></header><div class="window-content">' + (appMenuMarkup ? appMenuMarkup(appName) : '') + (appName === 'desktop-settings' ? settingsMarkup() : app.render(location)) + '</div><div class="resize-grip" aria-hidden="true"></div>';
    windowLayer.append(element);
    placeNewWindow(element);
    const task = document.createElement('button');
    task.className = 'task-entry';
    task.type = 'button';
    task.draggable = true;
    task.dataset.windowId = id;
    task.dataset.application = appName;
    task.title = app.title;
    task.setAttribute('aria-label', app.title);
    task.innerHTML = '<img src="' + escapeHTML(app.icon) + '" alt=""><span>' + escapeHTML(app.title) + '</span>';
    taskManager.append(task);
    const sharedId = sharedOptions.sharedId || 'pc-' + crypto.randomUUID();
    const state = { id, pid: 3000 + windowSequence, appName, location, sharedId, element, task, minimized: false, maximized: false, savedRect: null };
    windows.set(id, state);
    syncPinnedIndicators();
    element.addEventListener('pointerdown', () => focusWindow(id));
    element.querySelector('[data-window-action="close"]').addEventListener('click', () => closeWindow(id));
    element.querySelector('[data-window-action="minimize"]').addEventListener('click', () => minimizeWindow(id));
    element.querySelector('[data-window-action="maximize"]').addEventListener('click', () => toggleMaximize(id));
    task.addEventListener('click', () => {
      const current = windows.get(id);
      if (!current) return;
      if (current.minimized) restoreWindow(id);
      else if (activeId === id) minimizeWindow(id);
      else focusWindow(id);
    });
    setupDrag(state);
    setupWindowMenus(state);
    if (appName === 'desktop-settings') setupSettingsWindow(state);
    state.cleanup = app.mount?.(element, {
      close: () => closeWindow(id),
      setCloseGuard: (guard) => { state.beforeClose = guard; },
      openWindow: () => open(appName),
      location,
      readPreferences: () => ({ ...appliedDesktopSettings }),
      writePreferences: changes => applySettings({ ...appliedDesktopSettings, ...changes }),
      openFolderSettings: () => open('desktop-settings'),
      launch: open,
      getSimulatedProcesses,
      terminateSimulatedProcess,
      sharedId,
      shareAction: (action) => shareWindowAction(sharedId, action),
      getSharedWindows: sharedWindowRecords,
      getSharedDesktopSettings: sharedDesktopSettings,
      setTitle: (title) => {
        element.querySelector('.window-caption').textContent = title;
        element.setAttribute('aria-label', title);
        task.title = title;
        task.setAttribute('aria-label', title);
        task.querySelector('span').textContent = title;
      }
    });
    if (!sharedOptions.remote && appName !== 'konnect' && appName !== 'desktop-settings') {
      notifyShared({ type: 'window-open', sharedId, appName, location: location || '', minimized: false, maximized: false, geometry: readWindowGeometry(element), url: state.sharedUrl || '' });
    }
    focusWindow(id);
    setLauncher(false);
    return id;
  }
  function setupDrag(state) {
    state.motionCleanup = installWindowMotion(state, {
      focus: () => focusWindow(state.id),
      preferences: () => appliedDesktopSettings,
      onDrop: () => notifyShared({ type: 'window-geometry', sharedId: state.sharedId, geometry: readWindowGeometry(state.element) })
    });
    state.element.addEventListener('dblclick', (event) => {
      if (event.target.closest('[data-window-drag]') && !event.target.closest('button')) {
        if (appliedDesktopSettings.titlebarAction === 'minimize') minimizeWindow(state.id);
        else if (appliedDesktopSettings.titlebarAction === 'maximize') toggleMaximize(state.id);
      }
    });
  }
  function renderAboutTab(tab) {
    const pages = {
      about: originalAboutContent,
      bugs: '<p>Software can always be improved, and the KDE team is ready to do so. However, you - the user - must tell us when something does not work as expected or could be done better.</p><p>KDE has a bug tracking system. Visit <a class="about-link" href="https://bugs.kde.org/" data-about-url="https://bugs.kde.org/">https://bugs.kde.org/</a> or use the "Report Bug..." dialog from the "Help" menu to report bugs.</p><p>If you have a suggestion for improvement then you are welcome to use the bug tracking system to register your wish. Make sure you use the severity called "Wishlist".</p>',
      join: '<p>You do not have to be a software developer to be a member of the KDE team. You can join the language teams that translate program interfaces. You can provide graphics, themes, sounds, and improved documentation. You decide!</p><p>Visit <a class="about-link" href="https://community.kde.org/Get_Involved" data-about-url="https://community.kde.org/Get_Involved">https://community.kde.org/Get_Involved</a> for information on some projects in which you can participate.</p><p>If you need more information or documentation, then a visit to <a class="about-link" href="https://develop.kde.org/" data-about-url="https://develop.kde.org/">https://develop.kde.org/</a> will provide you with what you need.</p>',
      support: '<p>KDE software is and will always be available free of charge, however creating it is not free.</p><p>To support development the KDE community has formed the KDE e.V., a non-profit organization legally founded in Germany. KDE e.V. represents the KDE community in legal and financial matters. See <a class="about-link" href="https://ev.kde.org/" data-about-url="https://ev.kde.org/">https://ev.kde.org/</a> for information on KDE e.V.</p><p>KDE benefits from many kinds of contributions, including financial. We use the funds to reimburse members and others for expenses they incur when contributing. Further funds are used for legal support and organizing conferences.</p><p>We would like to encourage you to support our efforts with a financial donation, using one of the ways described at <a class="about-link" href="https://www.kde.org/community/donations/" data-about-url="https://www.kde.org/community/donations/">https://www.kde.org/community/donations/</a>.</p><p>Thank you very much in advance for your support.</p>'
    };
    aboutCopy.innerHTML = pages[tab] || pages.about;
    about.querySelectorAll('[data-about-tab]').forEach((button) => button.classList.toggle('selected', button.dataset.aboutTab === tab));
  }
  function setupWindowMenus(state) {
    const help = state.element.querySelector('.help-menu-trigger');
    const dropdown = state.element.querySelector('.help-dropdown');
    if (help && dropdown) help.addEventListener('click', () => {
      dropdown.hidden = !dropdown.hidden;
      help.setAttribute('aria-expanded', String(!dropdown.hidden));
    });
    state.element.querySelectorAll('[data-about-kde]').forEach((button) => button.addEventListener('click', () => {
      about.hidden = false;
      renderAboutTab('about');
      about.querySelector('#about-title').textContent = 'About KDE — ' + appDefinitions[state.appName].title;
      dropdown.hidden = true;
      if (help) help.setAttribute('aria-expanded', 'false');
      focusWindow(state.id);
    }));
    state.element.querySelectorAll('[data-dolphin-location]').forEach((button) => button.addEventListener('click', () => open('dolphin', button.dataset.dolphinLocation)));
    state.element.addEventListener('click', (event) => {
      const fileNav = event.target.closest('[data-file-nav]');
      if (fileNav) {
        const location = state.element.querySelector('.file-location');
        if (location) location.textContent = fileNav.dataset.fileNav === 'up' ? '/home' : fileNav.dataset.fileNav === 'back' ? '/home/plasma' : '/home/plasma/Documents';
      }
    });
  }
  function settingsMarkup() {
    return '<section class="folder-settings" data-settings-root><aside class="settings-sidebar" aria-label="Desktop settings">' +
      '<button class="settings-tab selected" data-settings-tab="wallpaper"><img src="' + ICONS.favorites + '" alt="">Wallpaper</button>' +
      '<button class="settings-tab" data-settings-tab="icons"><img src="' + ICONS.all + '" alt="">Icons</button>' +
      '<button class="settings-tab" data-settings-tab="mouse"><img src="' + ICONS.internet + '" alt="">Change Mouse</button>' +
      '<button class="settings-tab" data-settings-tab="location"><img src="' + ICONS.home + '" alt="">Location</button>' +
      '<button class="settings-tab" data-settings-tab="about"><img src="' + ICONS.settings + '" alt="">About</button></aside>' +
      '<main class="settings-main"><div class="settings-page" data-settings-page></div><footer class="settings-footer"><span class="settings-saved" aria-live="polite"></span><span class="settings-footer-spacer"></span><button data-settings-action="ok">OK</button><button data-settings-action="cancel">Cancel</button><button data-settings-action="apply" disabled>Apply</button></footer></main></section>';
  }
  function selectedSetting(name) { return stagedSettings[name]; }
  function settingSelect(name, options) {
    return '<select data-setting="' + name + '">' + options.map((o) => '<option value="' + o[0] + '" ' + (String(selectedSetting(name)) === String(o[0]) ? 'selected' : '') + '>' + o[1] + '</option>').join('') + '</select>';
  }
  function wallpaperPage() {
    const choices = stagedSettings.wallpaperUrl ? [...WALLPAPERS, { id: 'custom', name: stagedSettings.wallpaperName || 'Custom image', image: stagedSettings.wallpaperUrl, author: 'Added image' }] : WALLPAPERS;
    const cards = choices.map((wallpaper) => '<button class="wallpaper-card ' + (stagedSettings.wallpaper === wallpaper.id ? 'wallpaper-selected' : '') + '" data-wallpaper="' + wallpaper.id + '" aria-pressed="' + (stagedSettings.wallpaper === wallpaper.id) + '"><span class="wallpaper-thumb wallpaper-thumb-' + wallpaper.id + '"' + (wallpaper.image ? ' style="background-image:url(&quot;' + escapeHTML(wallpaper.image) + '&quot;)"' : '') + '></span><span class="wallpaper-name">' + escapeHTML(wallpaper.name) + '</span><small>' + escapeHTML(wallpaper.author) + '</small></button>').join('');
    return '<h2>Wallpaper</h2><div class="settings-field-row"><label>Layout</label>' + settingSelect('layout', [['folder','Folder View'],['desktop','Desktop']]) + '</div>' +
      '<div class="settings-field-row"><label>Wallpaper Type</label>' + settingSelect('wallpaperType', [['image','Image'],['color','Plain Color'],['slideshow','Slideshow']]) + '</div>' +
      (stagedSettings.wallpaperType === 'color' ? '<div class="settings-field-row"><label>Color</label><input data-setting="solidColor" type="color" value="' + escapeHTML(stagedSettings.solidColor) + '"><span>' + escapeHTML(stagedSettings.solidColor) + '</span></div>' : '') +
      '<div class="settings-field-row"><label>Positioning</label>' + settingSelect('wallpaperFit', [['cover','Scaled and Cropped'],['scaled','Scaled'],['keep','Scaled, Keep Proportions'],['centered','Centered'],['tiled','Tiled']]) + '</div>' +
      '<div class="wallpaper-grid">' + cards + '</div><div class="settings-actions-row"><button class="secondary-button" data-add-wallpaper>Add Image…</button><input class="wallpaper-file-input" type="file" accept="image/*" hidden></div>';
  }
  function iconsPage() {
    return '<h2>Icons</h2><div class="settings-field-row"><label>Icon size</label>' + settingSelect('iconSize', [['32','Small'],['48','Medium'],['64','Large']]) + '</div><div class="settings-field-row"><label>Label width</label>' + settingSelect('labelWidth', [['narrow','Narrow'],['medium','Medium'],['wide','Wide']]) + '</div><div class="settings-field-row"><label>Text lines</label>' + settingSelect('textLines', [['1','1'],['2','2'],['3','3']]) + '</div><div class="settings-field-row"><label>Sorting</label>' + settingSelect('sort', [['manual','Manual'],['name','Name'],['size','Size'],['date','Date']]) + '</div><p class="settings-hint">Desktop icons use the existing Breeze artwork and align to the FolderView grid.</p>';
  }
  function mousePage() {
    const theme = CURSOR_THEMES[stagedSettings.cursorTheme] || CURSOR_THEMES['breeze-plasma6'];
    const role = CURSOR_ROLES.find((item) => item.id === selectedCursorRole) || CURSOR_ROLES[0];
    const customSprite = stagedSettings.cursorSprites?.[role.id];
    const previewPath = theme.previews?.[role.id] ? theme.source + theme.previews[role.id] : '';
    const previewImage = customSprite || previewPath;
    const spritePreview = previewImage ? '<img src="' + escapeHTML(previewImage) + '" alt="">' : '<span aria-hidden="true">↖</span>';
    const roleOptions = CURSOR_ROLES.map((item) => '<option value="' + item.id + '" ' + (item.id === role.id ? 'selected' : '') + '>' + item.label + '</option>').join('');
    const isDefault = stagedSettings.cursorTheme === 'breeze-plasma6' && !Object.keys(stagedSettings.cursorSprites || {}).length;
    return '<h2>Change Mouse</h2><div class="settings-field-row"><label>Vertical Scroll</label>' + settingSelect('scrollAction', [['virtual-desktop','Switch Virtual Desktop'],['zoom','Zoom desktop'],['nothing','Do nothing']]) + '</div><div class="settings-field-row"><label>Right Button</label>' + settingSelect('rightAction', [['menu','Standard Menu'],['nothing','Do nothing']]) + '</div><div class="settings-field-row"><label>Middle Button</label>' + settingSelect('middleAction', [['paste','Paste'],['nothing','Do nothing']]) + '</div>' +
      '<section class="cursor-manager"><div class="cursor-theme-row"><div class="cursor-preview">' + spritePreview + '</div><div class="cursor-skin-copy"><strong>Mouse sprite set</strong><span>' + escapeHTML(theme.name) + '</span><small>Choose a full set or customize any sprite below.</small></div>' + settingSelect('cursorTheme', [['oxygen-zion','Oxygen Zion'],['breeze-plasma6','Breeze Plasma 6']]) + '</div>' +
      '<div class="cursor-role-row"><label for="cursor-role-select">Mouse sprite</label><select id="cursor-role-select" class="cursor-role-select">' + roleOptions + '</select><span class="cursor-role-name">' + escapeHTML(role.label) + (customSprite ? ' · Custom' : '') + '</span><button type="button" class="secondary-button" data-cursor-upload>Change Sprite…</button><input class="cursor-file-input" type="file" accept="image/png,image/gif,image/webp,image/svg+xml" hidden></div>' +
      '<div class="cursor-manager-footer"><span class="cursor-error" data-cursor-error role="status"></span><button type="button" class="secondary-button" data-cursor-reset ' + (isDefault ? 'disabled' : '') + '>Reset</button></div></section>';
  }
  function locationPage() {
    return '<h2>Location</h2><div class="settings-field-row location-value"><label>Show Desktop folder</label><code>desktop:/</code></div><label class="settings-check"><input type="checkbox" data-setting="showActivityFiles" ' + (stagedSettings.showActivityFiles ? 'checked' : '') + '> Show files linked to the current activity</label>';
  }
  function aboutPage() {
    return '<h2>About</h2><div class="about-plasma-card"><img src="' + ICONS.plasma + '" alt=""><div><strong>KDE Plasma 6.8.0</strong><span>KDE Frameworks · Qt version: simulated</span></div></div><p class="settings-hint">This desktop is a browser simulation. The version labels above are simulated and do not describe the browser host operating system.</p>';
  }
  function renderSettingsPage() {
    const root = document.querySelector('[data-settings-root]');
    if (!root) return;
    root.querySelectorAll('[data-settings-tab]').forEach((button) => button.classList.toggle('selected', button.dataset.settingsTab === settingsTab));
    const page = root.querySelector('[data-settings-page]');
    page.innerHTML = settingsTab === 'wallpaper' ? wallpaperPage() : settingsTab === 'icons' ? iconsPage() : settingsTab === 'mouse' ? mousePage() : settingsTab === 'location' ? locationPage() : aboutPage();
    root.querySelector('[data-settings-action="apply"]').disabled = JSON.stringify(stagedSettings) === JSON.stringify(appliedDesktopSettings);
  }
  function setupSettingsWindow(state) {
    let original = clone(appliedDesktopSettings);
    renderSettingsPage();
    const root = state.element.querySelector('[data-settings-root]');
    root.addEventListener('click', (event) => {
      const tab = event.target.closest('[data-settings-tab]');
      if (tab) { settingsTab = tab.dataset.settingsTab; renderSettingsPage(); return; }
      const wallpaper = event.target.closest('[data-wallpaper]');
      if (wallpaper) { stagedSettings.wallpaper = wallpaper.dataset.wallpaper; stagedSettings.wallpaperType = stagedSettings.wallpaperType === 'color' ? 'image' : stagedSettings.wallpaperType; renderSettingsPage(); return; }
      if (event.target.closest('[data-add-wallpaper]')) { root.querySelector('.wallpaper-file-input').click(); return; }
      if (event.target.closest('[data-cursor-upload]')) { root.querySelector('.cursor-file-input').click(); return; }
      if (event.target.closest('[data-cursor-reset]')) {
        stagedSettings.cursorTheme = 'breeze-plasma6';
        stagedSettings.cursorSprites = {};
        stagedSettings.cursorSpriteNames = {};
        stagedSettings.cursorImage = '';
        stagedSettings.cursorName = '';
        selectedCursorRole = 'default';
        renderSettingsPage();
        return;
      }
      const action = event.target.closest('[data-settings-action]');
      if (!action) return;
      if (action.dataset.settingsAction === 'cancel') { stagedSettings = clone(appliedDesktopSettings); renderSettingsPage(); if (state.id) closeWindow(state.id); return; }
      if (action.dataset.settingsAction === 'apply' || action.dataset.settingsAction === 'ok') {
        const changed = Object.fromEntries(Object.entries(stagedSettings).filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(original[key])));
        applySettings({ ...appliedDesktopSettings, ...changed });
        original = clone(appliedDesktopSettings);
        stagedSettings = clone(appliedDesktopSettings);
        const saved = root.querySelector('.settings-saved');
        saved.textContent = 'Settings applied';
        setTimeout(() => { if (saved.isConnected) saved.textContent = ''; }, 1600);
        renderSettingsPage();
        if (action.dataset.settingsAction === 'ok' && state.id) closeWindow(state.id);
      }
    });
    root.addEventListener('change', (event) => {
      const input = event.target.closest('[data-setting]');
      if (input) {
        let value = input.type === 'checkbox' ? input.checked : input.value;
        if (input.dataset.setting === 'iconSize' || input.dataset.setting === 'textLines') value = Number(value);
        stagedSettings[input.dataset.setting] = value;
        if (input.dataset.setting === 'cursorTheme') {
          stagedSettings.cursorSprites = {};
          stagedSettings.cursorSpriteNames = {};
        }
        renderSettingsPage();
      }
      if (event.target.matches('.cursor-role-select')) {
        selectedCursorRole = event.target.value;
        renderSettingsPage();
        return;
      }
      if (event.target.matches('.cursor-file-input') && event.target.files[0]) {
        const file = event.target.files[0];
        const error = root.querySelector('[data-cursor-error]');
        if (!file.type.startsWith('image/') || file.size > 128 * 1024) {
          if (error) error.textContent = file.size > 128 * 1024 ? 'Choose an image smaller than 128 KB.' : 'Choose a supported image file.';
          return;
        }
        const reader = new FileReader();
        reader.onerror = () => { if (error) error.textContent = 'Could not load that image.'; };
        reader.onload = () => {
          const image = new Image();
          image.onload = () => {
            if (image.naturalWidth > 128 || image.naturalHeight > 128 || !image.naturalWidth || !image.naturalHeight) {
              const currentError = root.querySelector('[data-cursor-error]');
              if (currentError) currentError.textContent = 'Cursor images must be 128 × 128 px or smaller.';
              return;
            }
            stagedSettings.cursorSprites = { ...(stagedSettings.cursorSprites || {}), [selectedCursorRole]: String(reader.result) };
            stagedSettings.cursorSpriteNames = { ...(stagedSettings.cursorSpriteNames || {}), [selectedCursorRole]: file.name };
            renderSettingsPage();
          };
          image.onerror = () => { const currentError = root.querySelector('[data-cursor-error]'); if (currentError) currentError.textContent = 'Could not read that image.'; };
          image.src = String(reader.result);
        };
        reader.readAsDataURL(file);
        return;
      }
      if (event.target.matches('.wallpaper-file-input') && event.target.files[0]) {
        const file = event.target.files[0];
        importWallpaper(file).then(values => {
          if (!root.isConnected) return;
          Object.assign(stagedSettings, values);
          renderSettingsPage();
        }).catch(() => toast('Could not import that wallpaper. Try a smaller image.'));
      }
    });
  }

  function addDesktopItem(name, kind) {
    const id = 'user-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
    desktopItems.push({ id, name, kind, icon: ICONS.folder, location: 'home', created: Date.now(), size: 0 });
    persistItems();
    renderDesktopItems();
  }
  function addDesktopShortcut(name, app, icon) {
    if (desktopItems.some((item) => item.app === app)) return;
    const id = 'app-' + app;
    desktopItems.push({ id, name, app, kind: 'app', icon, location: 'home', created: Date.now(), size: 0 });
    persistItems();
    renderDesktopItems();
  }
  function showPrompt(title, label, callback) {
    const layer = document.createElement('div');
    layer.className = 'shell-dialog-backdrop';
    layer.innerHTML = '<form class="shell-prompt" role="dialog" aria-modal="true"><h2>' + escapeHTML(title) + '</h2><label>' + escapeHTML(label) + '<input name="value" required maxlength="80" autocomplete="off"></label><footer><button type="button" data-prompt-cancel>Cancel</button><button class="primary-action" type="submit">Create</button></footer></form>';
    dialogLayer.append(layer);
    const form = layer.querySelector('form');
    const input = form.querySelector('input');
    input.focus();
    form.addEventListener('submit', (event) => { event.preventDefault(); const value = input.value.trim(); if (value) callback(value); layer.remove(); });
    layer.querySelector('[data-prompt-cancel]').addEventListener('click', () => layer.remove());
    layer.addEventListener('pointerdown', (event) => { if (event.target === layer) layer.remove(); });
  }
  function toast(message) {
    let node = desktop.querySelector('.shell-toast');
    if (!node) { node = document.createElement('div'); node.className = 'shell-toast'; desktop.append(node); }
    node.textContent = message;
    node.classList.add('toast-show');
    clearTimeout(node._hideTimer);
    node._hideTimer = setTimeout(() => node.classList.remove('toast-show'), 2200);
  }
  function closeContext() { contextMenu.hidden = true; contextSelectedId = null; }
  function openContext(x, y, itemId) {
    contextSelectedId = itemId || null;
    if (itemId && !selectedItems.has(itemId)) { selectedItems = new Set([itemId]); renderDesktopItems(); }
    contextMenu.innerHTML = '<div class="context-row-wrap"><button class="context-row" data-submenu="new"><img src="' + ICONS.folder + '" alt=""><span>Create New</span><b>›</b></button><div class="context-submenu"><button data-menu-action="new-folder">Folder…</button><button data-menu-action="new-text">Text File…</button><button data-menu-action="new-html">HTML File…</button><button data-menu-action="new-link">Link to Location (URL)…</button></div></div>' +
      '<button class="context-row" data-menu-action="paste"><img src="' + ICONS.clipboard + '" alt=""><span>Paste</span></button><button class="context-row" data-menu-action="select-all"><img src="' + ICONS.all + '" alt=""><span>Select All</span></button><button class="context-row" data-menu-action="refresh"><img src="' + ICONS.browser + '" alt=""><span>Refresh Desktop</span></button><div class="context-separator"></div>' +
      '<div class="context-row-wrap"><button class="context-row" data-submenu="icons"><img src="' + ICONS.favorites + '" alt=""><span>Icons</span><b>›</b></button><div class="context-submenu"><button data-menu-action="arrange">Arrange in Columns</button><button data-menu-action="sort-name">Sort by Name</button><button data-menu-action="align">Align to Grid</button></div></div><div class="context-separator"></div>' +
      '<button class="context-row" data-menu-action="konsole"><img src="assets/breeze/utilities-terminal.png" alt=""><span>Open Konsole</span></button><button class="context-row" data-menu-action="display"><img src="' + ICONS.settings + '" alt=""><span>Configure Display Settings…</span></button><button class="context-row" data-menu-action="wallpaper"><img src="' + ICONS.settings + '" alt=""><span>Wallpaper and Grid Settings…</span></button><button class="context-row" data-menu-action="edit"><img src="' + ICONS.plasma + '" alt=""><span>' + (editMode ? 'Exit Edit Mode' : 'Enter Edit Mode') + '</span></button>';
    contextMenu.hidden = false;
    contextMenu.classList.remove('opens-left');
    const width = 250, height = 376;
    contextMenu.style.left = Math.max(6, Math.min(x, innerWidth - width - 6)) + 'px';
    contextMenu.style.top = Math.max(6, Math.min(y, innerHeight - height - 6)) + 'px';
    if (x + width + 196 > innerWidth) contextMenu.classList.add('opens-left');
    contextMenu.querySelector('.context-row').focus();
  }
  function handleMenuAction(action) {
    if (action === 'new-folder') showPrompt('Create Folder', 'Folder name', (name) => addDesktopItem(name, 'folder'));
    if (action === 'new-text') showPrompt('Create Text File', 'File name', (name) => addDesktopItem(name.endsWith('.txt') ? name : name + '.txt', 'file'));
    if (action === 'new-html') showPrompt('Create HTML File', 'File name', (name) => addDesktopItem(name.endsWith('.html') ? name : name + '.html', 'file'));
    if (action === 'new-link') showPrompt('Create Link to Location', 'Name or URL', (name) => addDesktopItem(name, 'link'));
    if (action === 'select-all') { selectedItems = new Set(desktopItems.map((item) => item.id)); renderDesktopItems(); }
    if (action === 'refresh' || action === 'arrange' || action === 'align') { renderDesktopItems(); toast('Desktop refreshed'); }
    if (action === 'sort-name') { appliedDesktopSettings.sort = 'name'; renderDesktopItems(); }
    if (action === 'konsole') open('konsole');
    if (action === 'display') open('settings', 'display');
    if (action === 'wallpaper') open('settings', 'wallpaper');
    if (action === 'edit') { editMode = !editMode; desktop.classList.toggle('edit-mode', editMode); toast(editMode ? 'Desktop edit mode' : 'Edit mode closed'); }
    if (action === 'paste') {
      if (!appliedDesktopSettings.clipboardAccess) { toast('Clipboard access is disabled in System Settings'); return; }
      if (navigator.clipboard && navigator.clipboard.readText) navigator.clipboard.readText().then((text) => { if (text) { addDesktopItem('Pasted text.txt', 'file'); toast('Clipboard text added to desktop'); } }).catch(() => toast('Clipboard access is unavailable'));
      else toast('Clipboard access is unavailable');
    }
    closeContext();
  }
  function syncDesktopSelection() {
    desktopIcons.querySelectorAll('.desktop-icon').forEach((icon) => {
      icon.classList.toggle('selected', selectedItems.has(icon.dataset.desktopItem));
    });
  }
  desktop.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || !event.isPrimary) return;
    if (event.target.closest('.desktop-icon, .panel, .launcher, .app-window, .about-window, .shell-popover, .desktop-context, .shell-dialog-layer')) return;
    if (event.target !== desktop && event.target !== desktopIcons) return;
    const bounds = desktop.getBoundingClientRect();
    const panel = desktop.querySelector('.panel');
    const panelTop = panel ? panel.getBoundingClientRect().top : bounds.bottom;
    selectionDrag = {
      pointerId: event.pointerId,
      touch: event.pointerType === 'touch' || event.pointerType === 'pen',
      x: event.clientX,
      y: event.clientY,
      bounds,
      bottom: Math.max(bounds.top, Math.min(bounds.bottom, panelTop)),
      additive: event.ctrlKey || event.metaKey,
      original: new Set(selectedItems),
      moved: false
    };
    if (!selectionDrag.touch) {
      try { desktop.setPointerCapture(event.pointerId); } catch {}
      event.preventDefault();
    }
  });
  desktop.addEventListener('pointermove', (event) => {
    const drag = selectionDrag;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (drag.touch) {
      if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 10) finishDesktopSelection(event, true);
      return;
    }
    // Re-measure every move so a resized browser window never leaves a stale, over-wide box.
    const bounds = desktop.getBoundingClientRect();
    const panelEl = desktop.querySelector('.panel');
    drag.bounds = bounds;
    drag.bottom = Math.max(bounds.top, Math.min(bounds.bottom, panelEl ? panelEl.getBoundingClientRect().top : bounds.bottom));
    drag.x = Math.max(bounds.left, Math.min(bounds.right, drag.x));
    drag.y = Math.max(bounds.top, Math.min(drag.bottom, drag.y));
    const x = Math.max(drag.bounds.left, Math.min(drag.bounds.right, event.clientX));
    const y = Math.max(drag.bounds.top, Math.min(drag.bottom, event.clientY));
    if (!drag.moved && Math.hypot(x - drag.x, y - drag.y) < 4) return;
    drag.moved = true;
    event.preventDefault();
    const left = Math.min(drag.x, x), top = Math.min(drag.y, y);
    const right = Math.max(drag.x, x), bottom = Math.max(drag.y, y);
    selectionRect.hidden = false;
    selectionRect.style.left = (left - drag.bounds.left) + 'px';
    selectionRect.style.top = (top - drag.bounds.top) + 'px';
    selectionRect.style.width = (right - left) + 'px';
    selectionRect.style.height = (bottom - top) + 'px';
    const box = { left, top, right, bottom };
    selectedItems = drag.additive ? new Set(drag.original) : new Set();
    for (const icon of desktopIcons.querySelectorAll('.desktop-icon')) {
      const rect = icon.getBoundingClientRect();
      if (rect.right >= box.left && rect.left <= box.right && rect.bottom >= box.top && rect.top <= box.bottom) {
        selectedItems.add(icon.dataset.desktopItem);
      }
    }
    syncDesktopSelection();
  });
  function finishDesktopSelection(event, canceled = false) {
    if (!selectionDrag || (event && selectionDrag.pointerId !== event.pointerId)) return;
    const drag = selectionDrag;
    selectionDrag = null;
    selectionRect.hidden = true;
    if (canceled) {
      selectedItems = new Set(drag.original);
    } else if (!drag.moved && !drag.additive) {
      selectedItems.clear();
    }
    syncDesktopSelection();
  }
  desktop.addEventListener('pointerup', (event) => finishDesktopSelection(event));
  window.addEventListener('resize', () => { if (selectionDrag) finishDesktopSelection(null, false); });
  desktop.addEventListener('pointercancel', (event) => finishDesktopSelection(event, true));

  desktop.addEventListener('contextmenu', (event) => {
    if (event.target.closest('.panel, .launcher, .app-window, .about-window, .shell-popover, .desktop-context')) return;
    event.preventDefault();
    if (appliedDesktopSettings.rightAction === 'nothing') return;
    finishDesktopSelection(null, true);
    setLauncher(false);
    const item = event.target.closest('.desktop-icon');
    openContext(event.clientX, event.clientY, item && item.dataset.desktopItem);
  });
  contextMenu.addEventListener('click', (event) => {
    const parent = event.target.closest('[data-submenu]');
    if (parent) { parent.parentElement.classList.toggle('submenu-open'); return; }
    const action = event.target.closest('[data-menu-action]');
    if (action) handleMenuAction(action.dataset.menuAction);
  });
  desktopIcons.addEventListener('click', (event) => {
    const item = event.target.closest('.desktop-icon');
    if (!item) return;
    const id = item.dataset.desktopItem;
    if (event.ctrlKey || event.metaKey || event.shiftKey) {
      if (selectedItems.has(id)) selectedItems.delete(id); else selectedItems.add(id);
    } else selectedItems = new Set([id]);
    syncDesktopSelection();
    item.focus({ preventScroll: true });
    if ((appliedDesktopSettings.singleClick && event.detail === 1 || event.detail === 0) && !event.ctrlKey && !event.metaKey && !event.shiftKey) activateDesktopItem(event);
  });
  desktopIcons.addEventListener('dblclick', event => { if (!appliedDesktopSettings.singleClick) activateDesktopItem(event); });
  function activateDesktopItem(event) {
    const item = event.target.closest('.desktop-icon');
    if (!item) return;
    const data = desktopItems.find((entry) => entry.id === item.dataset.desktopItem);
    if (data?.app) open(data.app);
    else if (data) open(data.kind === 'trash' ? 'dolphin' : 'dolphin', data.location || data.kind);
  }
  desktopIcons.addEventListener('auxclick', (event) => {
    if (event.button === 1 && appliedDesktopSettings.middleAction === 'paste') { event.preventDefault(); handleMenuAction('paste'); }
  });
  desktopIcons.addEventListener('wheel', (event) => {
    if (appliedDesktopSettings.scrollAction === 'virtual-desktop') {
      event.preventDefault();
      toast(event.deltaY > 0 ? 'Virtual Desktop 2' : 'Virtual Desktop 1');
    }
  }, { passive: false });
  desktopIcons.addEventListener('dragstart', (event) => {
    const item = event.target.closest('.desktop-icon');
    if (!item) return;
    event.dataTransfer.setData('text/plasma-desktop-id', item.dataset.desktopItem);
    event.dataTransfer.effectAllowed = 'move';
  });
  desktopIcons.addEventListener('dragover', (event) => { if (event.target.closest('.desktop-icon')) { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; } });
  desktopIcons.addEventListener('drop', (event) => {
    const target = event.target.closest('.desktop-icon');
    if (!target) return;
    event.preventDefault();
    const from = event.dataTransfer.getData('text/plasma-desktop-id');
    const to = target.dataset.desktopItem;
    const a = desktopItems.findIndex((i) => i.id === from), b = desktopItems.findIndex((i) => i.id === to);
    if (a >= 0 && b >= 0) { const [moving] = desktopItems.splice(a, 1); desktopItems.splice(b, 0, moving); appliedDesktopSettings.sort = 'manual'; persistItems(); renderDesktopItems(); }
  });
  document.addEventListener('pointerdown', (event) => {
    if (!contextMenu.hidden && !contextMenu.contains(event.target)) closeContext();
    if (!popover.hidden && !popover.contains(event.target) && !event.target.closest('[data-shell-popup]')) closePopover();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !about.hidden) { about.hidden = true; event.stopPropagation(); return; }
    if (!contextMenu.hidden) {
      if (event.key === 'Escape') { closeContext(); event.stopPropagation(); return; }
      if (['ArrowDown','ArrowUp'].includes(event.key)) {
        const buttons = [...contextMenu.querySelectorAll('button')].filter((b) => b.offsetParent !== null);
        const index = buttons.indexOf(document.activeElement);
        buttons[(index + (event.key === 'ArrowDown' ? 1 : buttons.length - 1)) % buttons.length]?.focus();
        event.preventDefault(); return;
      }
      if (event.key === 'ArrowRight') { document.activeElement.closest('.context-row-wrap')?.classList.add('submenu-open'); return; }
      if (event.key === 'ArrowLeft') { document.activeElement.closest('.context-submenu')?.parentElement.classList.remove('submenu-open'); return; }
    }
    if (event.key === 'Escape' && !popover.hidden) { closePopover(); event.stopPropagation(); return; }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a' && !event.target.matches('input,textarea,[contenteditable=true]')) {
      selectedItems = new Set(desktopItems.map((item) => item.id)); renderDesktopItems(); event.preventDefault();
    }
    if (['ArrowDown','ArrowUp','ArrowLeft','ArrowRight'].includes(event.key) && event.target.closest('.desktop-icons')) {
      const buttons = [...desktopIcons.querySelectorAll('.desktop-icon')];
      const index = buttons.indexOf(event.target.closest('.desktop-icon'));
      const step = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : -1;
      buttons[(index + step + buttons.length) % buttons.length]?.focus(); event.preventDefault();
    }
  }, true);
  about.addEventListener('click', (event) => {
    const tab = event.target.closest('[data-about-tab]');
    if (tab) { renderAboutTab(tab.dataset.aboutTab); return; }
    const link = event.target.closest('[data-about-url]');
    if (!link) return;
    event.preventDefault();
    const url = link.dataset.aboutUrl;
    const id = open('browser');
    if (!id) return;
    setTimeout(() => {
      const form = document.querySelector('[data-window-id="' + id + '"] .ff-url-form');
      const address = form?.querySelector('input');
      if (form && address) { address.value = url; form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); }
    }, 0);
  });
  document.querySelector('#about-close').addEventListener('click', () => { about.hidden = true; });
  document.querySelector('#about-done').addEventListener('click', () => { about.hidden = true; });

  const popupButtons = [...document.querySelectorAll('[data-shell-popup]')];
  function popupMarkup(type) {
    if (type === 'network') return '<header><img src="' + ICONS.network + '" alt=""><strong>Networks</strong><button data-popup-close aria-label="Close">×</button></header><div class="popup-content"><div class="popup-status">' + (trayState.wifi ? 'Connected to Wi-Fi' : 'Wi-Fi is off') + '</div><button class="quick-row" data-tray-action="wifi"><span class="quick-icon">◉</span><span><b>Wi-Fi</b><small>' + (trayState.wifi ? 'On · Plasma network' : 'Off') + '</small></span><span class="toggle ' + (trayState.wifi ? 'on' : '') + '"></span></button><button class="quick-row" data-tray-action="bluetooth"><span class="quick-icon">ᛒ</span><span><b>Bluetooth</b><small>' + (trayState.bluetooth ? 'On' : 'Off') + '</small></span><span class="toggle ' + (trayState.bluetooth ? 'on' : '') + '"></span></button><p class="simulated-note">Simulated controls. No device settings are changed.</p></div>';
    if (type === 'audio') return '<header><img src="' + ICONS.audio + '" alt=""><strong>Audio Volume</strong><button data-popup-close aria-label="Close">×</button></header><div class="popup-content"><label class="slider-row"><img src="' + ICONS.audio + '" alt=""><input type="range" min="0" max="100" value="' + trayState.volume + '" data-tray-range="volume"><output>' + trayState.volume + '%</output></label><button class="quick-row" data-tray-action="mute"><span class="quick-icon">◌</span><span><b>' + (trayState.muted ? 'Unmute' : 'Mute') + '</b><small>Built-in Audio Analog Stereo</small></span></button><button class="quick-row" data-tray-action="brightness"><span class="quick-icon">☼</span><span><b>Brightness</b><small>' + trayState.brightness + '%</small></span></button><p class="simulated-note">Simulated audio controls.</p></div>';
    if (type === 'brightness') return '<header><strong>Brightness</strong><button data-popup-close aria-label="Close">×</button></header><div class="popup-content"><label class="slider-row"><span class="quick-icon">☼</span><input type="range" min="5" max="100" value="' + trayState.brightness + '" data-tray-range="brightness"><output>' + trayState.brightness + '%</output></label><p class="simulated-note">Display brightness is simulated in this browser.</p></div>';
    if (type === 'battery') return '<header><img src="' + ICONS.battery + '" alt=""><strong>Power and Battery</strong><button data-popup-close aria-label="Close">×</button></header><div class="popup-content"><div class="battery-large"><img src="' + ICONS.battery + '" alt=""><strong>' + trayState.battery + '%</strong></div><p>Fully charged · Power supply connected</p><button class="quick-row" data-tray-action="brightness"><span class="quick-icon">☼</span><span><b>Brightness</b><small>' + trayState.brightness + '%</small></span></button><p class="simulated-note">Battery information is simulated.</p></div>';
    if (type === 'clipboard') return '<header><img src="' + ICONS.clipboard + '" alt=""><strong>Clipboard</strong><button data-popup-close aria-label="Close">×</button></header><div class="popup-content"><div class="popup-status">' + (trayState.clipboard ? escapeHTML(trayState.clipboard.slice(0,120)) : 'Clipboard is empty') + '</div><button class="secondary-button" data-tray-action="read-clipboard">Read clipboard</button><button class="secondary-button" data-tray-action="clear-clipboard">Clear history</button></div>';
    if (type === 'notifications') return '<header><img src="' + ICONS.notify + '" alt=""><strong>Notifications</strong><button data-popup-close aria-label="Close">×</button></header><div class="popup-content"><div class="notification-empty">' + (trayState.dnd ? 'Do Not Disturb is on' : 'You are all caught up') + '</div><button class="quick-row" data-tray-action="dnd"><span><b>Do Not Disturb</b><small>Pause simulated notifications</small></span><span class="toggle ' + (trayState.dnd ? 'on' : '') + '"></span></button></div>';
    if (type === 'applets') return '<header><strong>System Tray</strong><button data-popup-close aria-label="Close">×</button></header><div class="popup-content applet-grid"><button data-tray-open="brightness"><span>☼</span>Brightness</button><button data-tray-action="bluetooth"><span>ᛒ</span>Bluetooth</button><button data-tray-open="battery"><img src="' + ICONS.battery + '" alt="">Battery</button><button data-tray-open="clipboard"><img src="' + ICONS.clipboard + '" alt="">Clipboard</button><button data-tray-action="night"><span>☾</span>Night Color</button><button data-tray-open="notifications"><img src="' + ICONS.notify + '" alt="">Notifications</button></div>';
    return calendarMarkup();
  }
  function calendarMarkup() {
    const locale = appliedDesktopSettings.locale === 'system' ? undefined : appliedDesktopSettings.locale;
    const year = calendarDate.getFullYear(), month = calendarDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const days = new Date(year, month + 1, 0).getDate();
    const names = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(calendarDate);
    let cells = '<div class="calendar-week">' + ['S','M','T','W','T','F','S'].map((x) => '<span>' + x + '</span>').join('') + '</div><div class="calendar-days">';
    for (let blank = 0; blank < firstDay; blank++) cells += '<span></span>';
    for (let day = 1; day <= days; day++) cells += '<button class="calendar-day ' + (day === new Date().getDate() && month === new Date().getMonth() && year === new Date().getFullYear() ? 'today' : '') + '">' + day + '</button>';
    cells += '</div>';
    return '<header class="calendar-header"><button data-calendar="prev" aria-label="Previous month">‹</button><strong>' + names + '</strong><button data-calendar="next" aria-label="Next month">›</button><button data-popup-close aria-label="Close">×</button></header><div class="popup-content"><div class="calendar-now">' + new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date()) + '</div>' + cells + '</div>';
  }
  function openPopover(type, source) {
    if (!popover.hidden && popover.dataset.type === type) { closePopover(); return; }
    popupSource = source;
    popover.dataset.type = type;
    popover.innerHTML = popupMarkup(type);
    popover.hidden = false;
    const rect = source.getBoundingClientRect();
    const width = Math.min(360, innerWidth - 16);
    popover.style.left = Math.max(8, Math.min(rect.right - width, innerWidth - width - 8)) + 'px';
    popover.style.bottom = 'calc(52px + var(--panel-float-gap))';
    const input = popover.querySelector('input[type="range"]');
    if (input) input.focus({ preventScroll: true });
  }
  function closePopover() { popover.hidden = true; popupSource = null; }
  popupButtons.forEach((button) => button.addEventListener('click', (event) => { event.stopPropagation(); openPopover(button.dataset.shellPopup, button); }));
  popover.addEventListener('click', (event) => {
    if (event.target.closest('[data-popup-close]')) { closePopover(); return; }
    const cal = event.target.closest('[data-calendar]');
    if (cal) { calendarDate.setMonth(calendarDate.getMonth() + (cal.dataset.calendar === 'next' ? 1 : -1)); popover.innerHTML = calendarMarkup(); return; }
    const go = event.target.closest('[data-tray-open]');
    if (go) { openPopover(go.dataset.trayOpen, popupSource || document.querySelector('[data-shell-popup="applets"]')); return; }
    const action = event.target.closest('[data-tray-action]');
    if (!action) return;
    const key = action.dataset.trayAction;
    if (key === 'wifi') trayState.wifi = !trayState.wifi;
    if (key === 'bluetooth') trayState.bluetooth = !trayState.bluetooth;
    if (key === 'mute') trayState.muted = !trayState.muted;
    if (key === 'dnd') trayState.dnd = !trayState.dnd;
    if (key === 'night') trayState.nightColor = !trayState.nightColor;
    if (key === 'brightness') { openPopover('brightness', popupSource || action); return; }
    if (key === 'clear-clipboard') trayState.clipboard = '';
    if (key === 'read-clipboard') {
      if (!appliedDesktopSettings.clipboardAccess) { toast('Clipboard access is disabled in System Settings'); return; }
      if (navigator.clipboard && navigator.clipboard.readText) navigator.clipboard.readText().then((text) => { trayState.clipboard = text; if (!popover.hidden && popover.dataset.type === 'clipboard') popover.innerHTML = popupMarkup('clipboard'); }).catch(() => toast('Clipboard permission was not granted'));
      else toast('Clipboard access is unavailable');
    }
    const pref = { wifi: 'wifi', bluetooth: 'bluetooth', mute: 'muted', dnd: 'dnd', night: 'nightColor' }[key];
    if (pref) applySettings({ ...appliedDesktopSettings, [pref]: trayState[pref] });
    else popover.innerHTML = popupMarkup(popover.dataset.type);
  });
  popover.addEventListener('input', (event) => {
    const input = event.target.closest('[data-tray-range]');
    if (!input) return;
    trayState[input.dataset.trayRange] = Number(input.value);
    const output = input.parentElement.querySelector('output');
    if (output) output.value = input.value + '%';
    input.setAttribute('aria-valuetext', input.value + ' percent');
  });
  popover.addEventListener('change', event => {
    const key = event.target.dataset.trayRange;
    if (key === 'volume' || key === 'brightness') applySettings({ ...appliedDesktopSettings, [key]: Number(event.target.value) });
  });
  document.querySelector('#show-desktop').addEventListener('click', () => {
    const visible = [...windows.values()].filter((w) => !w.minimized);
    if (hiddenWindows.length) {
      hiddenWindows.forEach((id) => restoreWindow(id));
      hiddenWindows = [];
    } else {
      hiddenWindows = visible.map((w) => w.id);
      visible.forEach((w) => minimizeWindow(w.id));
    }
  });

  function sharedStateById(sharedId) { return [...windows.values()].find(state => state.sharedId === sharedId); }
  function applySharedAction(action) {
    if (!action) return;
    if (action.type === 'browser-navigate' && typeof action.sharedId === 'string' && typeof action.url === 'string') {
      const state = sharedStateById(action.sharedId);
      if (state?.appName === 'browser') {
        state.sharedUrl = action.url;
        window.dispatchEvent(new CustomEvent('konnect:browser-navigate', { detail: action }));
      }
      return;
    }
    if (action.type === 'desktop-settings') {
      const wasApplying = applyingSharedState;
      applyingSharedState = true;
      try { applySharedDesktopSettings(action.settings); } finally { applyingSharedState = wasApplying; }
      return;
    }
    if (typeof action.sharedId !== 'string') return;
    const wasApplying = applyingSharedState;
    applyingSharedState = true;
    try {
      let state = sharedStateById(action.sharedId);
      if (action.type === 'window-open') {
        if (!state && appDefinitions[action.appName] && action.appName !== 'konnect' && action.appName !== 'desktop-settings') {
          const id = open(action.appName, action.location || undefined, { sharedId: action.sharedId, remote: true });
          state = windows.get(id);
        }
        if (state && action.geometry) applyWindowGeometry(state.element, action.geometry);
        if (state && action.url && state.appName === 'browser') applySharedAction({ type: 'browser-navigate', sharedId: state.sharedId, url: action.url });
        if (state && action.maximized && !state.maximized) toggleMaximize(state.id);
        if (state && action.minimized && !state.minimized) minimizeWindow(state.id);
        return;
      }
      if (!state) return;
      if (action.type === 'window-close') closeWindow(state.id);
      if (action.type === 'window-minimize' && !state.minimized) minimizeWindow(state.id);
      if (action.type === 'window-restore' && state.minimized) restoreWindow(state.id);
      if (action.type === 'window-maximize' && !!action.maximized !== state.maximized) toggleMaximize(state.id);
      if (action.type === 'window-focus') focusWindow(state.id);
      if (action.type === 'window-geometry') applyWindowGeometry(state.element, action.geometry);
    } finally { applyingSharedState = wasApplying; }
  }
  function applySharedSnapshot(records, eventSettings) {
    const list = Array.isArray(records) ? records.slice(0, 32) : [];
    const sharedIds = new Set(list.map(item => item?.sharedId).filter(id => typeof id === 'string'));
    const wasApplying = applyingSharedState;
    applyingSharedState = true;
    try {
      applySharedDesktopSettings(eventSettings);
      for (const state of [...windows.values()]) {
        if (state.appName !== 'konnect' && !sharedIds.has(state.sharedId)) closeWindow(state.id);
      }
      for (const record of list) {
        if (!record || typeof record.sharedId !== 'string' || !appDefinitions[record.appName] || record.appName === 'konnect' || record.appName === 'desktop-settings') continue;
        applySharedAction({ ...record, type: 'window-open' });
      }
      const focused = list.find(record => record?.focused && !record.minimized);
      if (focused) applySharedAction({ type: 'window-focus', sharedId: focused.sharedId });
    } finally { applyingSharedState = wasApplying; }
  }
  window.addEventListener('konnect:state', event => applySharedSnapshot(event.detail?.windows, event.detail?.settings));
  window.addEventListener('konnect:action', event => applySharedAction(event.detail));

  function handleEscape() {
    if (!about.hidden) { about.hidden = true; return true; }
    const active = windows.get(activeId);
    const help = active && active.element.querySelector('.help-menu-trigger[aria-expanded="true"]');
    if (help) { const dropdown = active.element.querySelector('.help-dropdown'); dropdown.hidden = true; help.setAttribute('aria-expanded','false'); help.focus(); return true; }
    if (!popover.hidden) { closePopover(); return true; }
    if (!contextMenu.hidden) { closeContext(); return true; }
    return false;
  }
  renderDesktopItems();
  // Krita shows its startup splash before the main window appears.
  const openApp = (appName, location, sharedOptions = {}) => {
    if (appName === 'krita' && !sharedOptions.remote && ![...windows.values()].some(w => w.appName === 'krita')) {
      showKritaSplash(() => open(appName, location, sharedOptions));
      return null;
    }
    return open(appName, location, sharedOptions);
  };
  const processMemory = { browser: 420, dolphin: 112, settings: 148, 'desktop-settings': 72, discover: 236, kwrite: 96, konsole: 88, kcalc: 52, kmines: 64, krita: 610, kolourpaint: 138, gwenview: 154, gcompris: 206, kdenlive: 720, messenger: 188, konnect: 102, 'system-monitor': 96 };
  function getSimulatedProcesses() {
    return [...windows.values()].map(state => {
      const base = state.minimized ? 0.1 : ['browser','krita','kdenlive'].includes(state.appName) ? 1.2 : 0.35;
      return { pid: state.pid, application: state.appName, name: state.appName, title: appDefinitions[state.appName]?.title || state.appName, cpu: Number((base + Math.random() * (state.minimized ? 0.2 : 1.4)).toFixed(1)), memoryMB: (processMemory[state.appName] || 84) + (state.maximized ? 12 : 0), status: state.minimized ? 'Minimized' : 'Running' };
    });
  }
  function terminateSimulatedProcess(pid) {
    const state = [...windows.values()].find(item => item.pid === Number(pid));
    if (!state) return false;
    closeWindow(state.id);
    return true;
  }
  return { open: openApp, addDesktopShortcut, handleEscape, applySettings, getSimulatedProcesses, terminateSimulatedProcess, getSharedWindows: sharedWindowRecords, getSharedDesktopSettings: sharedDesktopSettings, get appliedDesktopSettings() { return clone(appliedDesktopSettings); } };
}
