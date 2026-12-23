import { discoverApp, installDiscoverIntegration } from './discover.js';
import { applySessionPerformance } from './session-performance.js';
import { installTouchContextMenus } from './touch-context.js';
import { systemSettingsApp } from './system-settings.js';
import { iconUrl, searchPages } from './settings-catalog.js';
import { kolourpaintApp } from "./kolourpaint.js";
import { kritaApp } from "./krita.js";
import { kwriteApp } from "./kwrite.js";
import { mountDolphinFiles, installKWriteIntegration } from "./kwrite-shell.js";
import { installDesktopShell } from "./desktop-shell.js";
import { installLogin } from "./login.js";
import { startFedoraBoot } from "./fedora-boot.js";
import { firefoxApp } from "./firefox.js";
import { messengerApp } from "./messenger.js";
import { konnectApp } from "./konnect.js";
import { konsoleApp, systemMonitorApp, installPlasmaExtras } from "./plasma-extras.js";
import { kcalcApp } from "./kcalc.js";
import { kminesApp } from "./kmines.js";
import { gwenviewApp } from "./gwenview.js";
import { gcomprisApp } from "./gcompris.js";
import { kdenliveApp } from "./kdenlive.js";

const launcher = document.querySelector("#launcher");
const launcherToggle = document.querySelector("#launcher-toggle");
const search = document.querySelector("#app-search");
let appEntries = [...document.querySelectorAll(".app-entry")];
const categoryButtons = [...document.querySelectorAll(".category-entry")];
let activeCategory = "favorites";
const aboutWindow = document.querySelector("#about-kde");
const launcherPowerButton = document.querySelector(".launcher-power");
const launcherPowerMenu = document.querySelector("#launcher-power-menu");

const appDefinitions = {
  discover: discoverApp,
  kwrite: kwriteApp,
  kolourpaint: kolourpaintApp,
  krita: kritaApp,
  dolphin: {
    title: "Dolphin",
    mount: mountDolphinFiles,
    icon: "assets/breeze/org.kde.dolphin.svg",
    render: (location = "home") => {
      const isTrash = location === "trash" || location === "Trash";
      const currentPath = isTrash ? "Trash" : location === "home" ? "/home/plasma" : location;
      const files = isTrash ? ["Trash is empty"] : ["Desktop", "Documents", "Downloads", "Music", "Pictures", "Videos"];
      return `<div class="file-toolbar"><button data-file-nav="back" aria-label="Back">‹</button><button data-file-nav="forward" aria-label="Forward">›</button><button data-file-nav="up" aria-label="Up">↑</button><div class="file-location">${currentPath}</div></div><div class="file-layout"><aside class="file-sidebar"><button class="file-place ${!isTrash ? "active" : ""}" data-dolphin-location="home">Home</button><button class="file-place">Recent</button><button class="file-place">Starred</button><button class="file-place ${isTrash ? "active" : ""}" data-dolphin-location="trash">Trash</button><button class="file-place">Network</button></aside><div class="file-grid">${isTrash ? `<div class="file-item"><img src="assets/breeze/user-trash.svg" alt="" /><span>${files[0]}</span></div>` : files.map((name) => `<div class="file-item"><img src="assets/breeze/places-folder.svg" alt="" /><span>${name}</span></div>`).join("")}</div></div>`;
    }
  },
  settings: systemSettingsApp,
  browser: firefoxApp,
  messenger: messengerApp,
  konnect: konnectApp,
  konsole: konsoleApp,
  kcalc: kcalcApp,
  kmines: kminesApp,
  gwenview: gwenviewApp,
  gcompris: gcomprisApp,
  kdenlive: kdenliveApp,
  "system-monitor": systemMonitorApp,
  "desktop-settings": {
    title: "Desktop Folder Settings — Plasma",
    icon: "assets/breeze/systemsettings.svg",
    render: () => ""
  }
};

const appMenus = {
  dolphin: ["File", "Edit", "View", "Go", "Tools", "Settings"],
  "desktop-settings": ["File"],
  konsole: ["File", "Edit", "View", "Bookmarks", "Plugins", "Settings"],
  kcalc: ["File", "Edit", "Settings"],
  kmines: ["Game", "Settings"],
  "system-monitor": ["File", "View", "Settings"]
};

function appMenuMarkup(appName) {
  if (appName === "discover" || appName === "settings" || appName === "kolourpaint" || appName === "kwrite" || appName === "browser" || appName === "messenger" || appName === "konnect" || appName === "gwenview" || appName === "krita" || appName === "gcompris" || appName === "kdenlive" || appName === "system-monitor") return "";
  const items = appMenus[appName].map((label) => `<button class="app-menu-item" type="button">${label}</button>`).join("");
  return `<nav class="app-menu-bar" aria-label="Application menu">${items}<span class="window-spacer"></span><button class="app-menu-item help-menu-trigger" type="button" aria-expanded="false">Help</button><div class="help-dropdown" hidden><button type="button" data-about-kde>About KDE</button></div></nav>`;
}

function setLauncher(open) {
  launcher.hidden = !open;
  launcherToggle.setAttribute("aria-expanded", String(open));
  if (open) { search.value = ""; filterLauncherApps(); requestAnimationFrame(() => search.focus()); }
}

const shell = installDesktopShell({ appDefinitions, appMenuMarkup, setLauncher });
installTouchContextMenus(document.querySelector('.desktop'));
const plasmaExtras = installPlasmaExtras(shell);
installKWriteIntegration(shell, appDefinitions);

launcherToggle.addEventListener("click", () => setLauncher(launcher.hidden));
launcherPowerButton.addEventListener("click", (event) => {
  event.stopPropagation();
  launcherPowerMenu.hidden = !launcherPowerMenu.hidden;
  launcherPowerButton.setAttribute("aria-expanded", String(!launcherPowerMenu.hidden));
});
launcherPowerMenu.addEventListener("click", (event) => {
  const button = event.target.closest("[data-power-action]");
  if (!button) return;
  const action = button.dataset.powerAction;
  launcherPowerMenu.hidden = true;
  launcherPowerButton.setAttribute("aria-expanded", "false");
  setLauncher(false);
  window.dispatchEvent(new CustomEvent("plasma:power-action", { detail: { action } }));
});
document.addEventListener("pointerdown", (event) => {
  if (!launcherPowerMenu.hidden && !launcherPowerMenu.contains(event.target) && !launcherPowerButton.contains(event.target)) {
    launcherPowerMenu.hidden = true;
    launcherPowerButton.setAttribute("aria-expanded", "false");
  }
  if (!launcher.hidden && !launcher.contains(event.target) && !launcherToggle.contains(event.target)) setLauncher(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  if (!launcherPowerMenu.hidden) {
    launcherPowerMenu.hidden = true;
    launcherPowerButton.setAttribute("aria-expanded", "false");
    launcherPowerButton.focus();
    return;
  }
  if (shell.handleEscape()) return;
  if (!launcher.hidden) {
    setLauncher(false);
    launcherToggle.focus();
  }
});
const settingsResults = document.createElement('div');
settingsResults.className = 'ss-launch-results';
document.querySelector('.launcher-app-grid').after(settingsResults);
settingsResults.addEventListener('click', event => {
  const button = event.target.closest('[data-page]');
  if (button) openApp('settings', button.dataset.page);
});
function filterLauncherApps() {
  const query = search.value.trim().toLocaleLowerCase();
  for (const entry of appEntries) {
    const categoryMatch = entry.dataset.categories.split(" ").includes(activeCategory);
    entry.hidden = (!query && !categoryMatch) || !query.split(/\s+/).every(word => entry.dataset.name.includes(word));
  }
  document.querySelector('#category-title').textContent = query ? 'Search Results' : categoryButtons.find(b => b.dataset.category === activeCategory)?.textContent.trim();
  const matches = query && document.documentElement.dataset.plasmaSearch !== 'false' ? searchPages(query) : [];
  settingsResults.innerHTML = matches.map(page => '<button data-page="' + page.id + '"><img src="' + iconUrl(page) + '" alt="">' + page.label + '</button>').join('');
  if (query && !matches.length && appEntries.every(item => item.hidden)) settingsResults.textContent = 'No matching applications or settings';
}

search.addEventListener("input", filterLauncherApps);
filterLauncherApps();
for (const button of categoryButtons) {
  button.addEventListener("click", () => {
    search.value = "";
    activeCategory = button.dataset.category;
    document.querySelector("#category-title").textContent = button.querySelector("span").textContent;
    for (const item of categoryButtons) item.classList.toggle("active", item === button);
    filterLauncherApps();
  });
}
search.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    const firstMatch = appEntries.find((entry) => !entry.hidden);
    if (firstMatch) openApp(firstMatch.dataset.app);
    else settingsResults.querySelector("button")?.click();
  }
});

function openApp(appName, location) {
  if (!appDefinitions[appName]) return;
  shell.open(appName, location);
  setLauncher(false);
}

document.querySelectorAll("[data-app]").forEach((shortcut) => {
  shortcut.addEventListener("click", () => openApp(shortcut.dataset.app, shortcut.dataset.location));
});
installDiscoverIntegration(shell, () => { appEntries = [...document.querySelectorAll('.app-entry')]; filterLauncherApps(); });
// Window controls are registered by installDesktopShell for every window.
// The shell module owns window focus, task entries, and the shared About dialog.

function updateClock() {
  const now = new Date();
  const prefs = shell.appliedDesktopSettings;
  const clockOptions = {hour: 'numeric', minute: '2-digit'};
  if (prefs.clockFormat !== 'system') clockOptions.hour12 = prefs.clockFormat === '12';
  document.querySelector("#clock-date").hidden = !prefs.showDate;
  const locale = prefs.locale === 'system' ? undefined : prefs.locale;
  document.querySelector("#clock-time").textContent = new Intl.DateTimeFormat(locale, clockOptions).format(now);
  document.querySelector("#clock-date").textContent = new Intl.DateTimeFormat(locale, { weekday: "short", month: "short", day: "numeric" }).format(now);
}
window.addEventListener('plasma:preferences', updateClock);
updateClock();
setInterval(updateClock, 15000);

const bootSplash = document.querySelector("#boot-splash");
const panel = document.querySelector(".panel");
function startDesktopSession({session = 'wayland'} = {}) {
const {timingScale} = applySessionPerformance(session);
const sessionDelay = ms => Math.round(ms * timingScale);
if (!shell.appliedDesktopSettings.splash) {
  bootSplash.hidden = true;
  panel.classList.add("boot-panel-ready");
  plasmaExtras.notifyReady();
  return;
}
// KSplash stages: fade content in, hide the busy indicator near the end, then reveal the desktop.
bootSplash.classList.remove("is-stage-2", "is-stage-5", "is-dismissing");
bootSplash.hidden = false;
setTimeout(() => bootSplash.classList.add("is-stage-2"), sessionDelay(150));
setTimeout(() => bootSplash.classList.add("is-stage-5"), sessionDelay(4200));
setTimeout(() => { bootSplash.classList.add("is-dismissing"); panel.classList.add("boot-panel-ready"); }, sessionDelay(5200));
setTimeout(() => { bootSplash.hidden = true; plasmaExtras.notifyReady(); }, sessionDelay(5750));
}
bootSplash.addEventListener("contextmenu", (event) => { event.preventDefault(); event.stopPropagation(); });
installLogin({ onLogin: startDesktopSession });
startFedoraBoot();
