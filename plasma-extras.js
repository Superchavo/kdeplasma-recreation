import { systemMonitorApp } from './system-monitor.js';
export { systemMonitorApp };

const TERMINAL_ICON = 'assets/breeze/utilities-terminal.png';
const escapeHTML = (value) => String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export { konsoleApp } from './konsole.js';

export function installPlasmaExtras(shell) {
  window.plasmaOpenApp = (name) => shell.open(name);
  const desktop = document.querySelector('.desktop');
  const dragSelector = '.app-entry, .panel-button[data-app], .desktop-icon[data-app], .task-entry';
  document.querySelectorAll(dragSelector).forEach(item => { item.draggable = true; });
  document.addEventListener('dragstart', event => {
    const item = event.target.closest?.(dragSelector);
    if (!item || !event.dataTransfer) return;
    const appName = item.dataset.app || item.dataset.application;
    if (!appName) return;
    event.dataTransfer.effectAllowed = 'copy';
    event.dataTransfer.setData('application/x-plasma-app', appName);
    event.dataTransfer.setData('text/plain', appName);
  });
  let stack = document.querySelector('#kde-toast-stack');
  if (!stack) { stack = document.createElement('div'); stack.id = 'kde-toast-stack'; stack.className = 'kde-toast-stack'; desktop.append(stack); }
  window.showKdeNotification = ({ app = 'Plasma', title = 'Notification', body = '', iconName = 'notifications', timeout = 4500 } = {}) => {
    if (document.documentElement.dataset.plasmaQuiet === 'true') return;
    const toast = document.createElement('article'); toast.className = 'kde-toast';
    const head = document.createElement('div'); head.className = 'kde-toast-head';
    const img = document.createElement('img'); img.src = iconName === 'utilities-terminal' ? TERMINAL_ICON : 'assets/breeze/notifications.svg'; img.alt = '';
    const appName = document.createElement('span'); appName.textContent = app;
    const close = document.createElement('button'); close.type = 'button'; close.setAttribute('aria-label', 'Dismiss notification'); close.textContent = '×';
    head.append(img, appName, close);
    const strong = document.createElement('strong'); strong.textContent = title;
    toast.append(head, strong);
    if (body) { const copy = document.createElement('p'); copy.textContent = body; toast.append(copy); }
    stack.append(toast);
    const dismiss = () => { toast.classList.add('toast-leaving'); setTimeout(() => toast.remove(), 180); };
    close.addEventListener('click', dismiss);
    if (timeout > 0) setTimeout(dismiss, timeout);
  };
  window.showKdeErrorDialog = ({ title = 'KDialog', message = '', type = 'info' } = {}) => {
    const layer = document.querySelector('#shell-dialog-layer');
    const backdrop = document.createElement('div'); backdrop.className = 'shell-dialog-backdrop';
    const box = document.createElement('section'); box.className = 'shell-prompt kde-message'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
    const heading = document.createElement('h2'); heading.textContent = title;
    const copy = document.createElement('p'); copy.textContent = message;
    const footer = document.createElement('footer'); const ok = document.createElement('button'); ok.className = 'primary-action'; ok.textContent = 'OK'; footer.append(ok);
    box.dataset.dialogType = type; box.append(heading, copy, footer); backdrop.append(box); layer.append(backdrop);
    const close = () => backdrop.remove(); ok.addEventListener('click', close); backdrop.addEventListener('pointerdown', event => { if (event.target === backdrop) close(); }); ok.focus();
  };

  const panel = document.querySelector('.panel');
  if (panel && !panel.querySelector('[data-pinned="konsole"]')) {
    const button = document.createElement('button'); button.className = 'panel-button pinned konsole-pin'; button.dataset.app = 'konsole'; button.dataset.pinned = 'konsole'; button.title = 'Konsole'; button.setAttribute('aria-label', 'Konsole');
    const img = document.createElement('img'); img.src = TERMINAL_ICON; img.alt = ''; button.append(img);
    const divider = panel.querySelector('.panel-divider'); divider ? divider.after(button) : panel.prepend(button);
  }
  shell.addDesktopShortcut?.('Konsole', 'konsole', TERMINAL_ICON);

  const menu = document.createElement('div'); menu.className = 'plasma-extra-menu'; menu.hidden = true; desktop.append(menu);
  const closeMenu = () => { menu.hidden = true; };
  const placeMenu = (x, y) => { menu.style.left = Math.max(6, Math.min(x, innerWidth - 210)) + 'px'; menu.style.top = Math.max(6, Math.min(y, innerHeight - 150)) + 'px'; };
  const addMenuItem = (label, action) => { const button = document.createElement('button'); button.type = 'button'; button.textContent = label; button.addEventListener('click', () => { closeMenu(); action(); }); menu.append(button); };
  document.addEventListener('contextmenu', event => {
    const file = event.target.closest('.file-grid .file-item');
    if (!file) return;
    event.preventDefault(); event.stopPropagation(); event.stopImmediatePropagation();
    const name = file.querySelector('span')?.textContent || 'Item';
    menu.replaceChildren();
    addMenuItem('Open', () => file.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })));
    addMenuItem('Open Konsole Here', () => shell.open('konsole'));
    addMenuItem('Send Notification', () => window.showKdeNotification({ app: 'Dolphin', title: 'Selected Item', body: name }));
    addMenuItem('Properties (KDialog)', () => window.showKdeErrorDialog({ title: 'Properties for ' + name, message: 'File: ' + name + '\nFilesystem: KDE Plasma Virtual Tree' }));
    menu.hidden = false; placeMenu(event.clientX, event.clientY);
  }, true);
  document.addEventListener('pointerdown', event => { if (!menu.contains(event.target)) closeMenu(); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closeMenu(); });

  return { notifyReady: () => {} };
}
