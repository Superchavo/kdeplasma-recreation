// Krita 5.2 startup splash (libs/ui/kis_splash_screen.cpp + KisApplication::start()).
import { kritaSplashResources } from './krita-splash-assets.js';

const VERSION = '5.2.9';
const FIRST_RUN_KEY = 'krita-initialized';
const BRANDING = 'assets/kde/applications/org.kde.krita.svg';
let active = null;

function steps(firstRun) {
  const list = [['Initializing Globals...', 420], ['Adding resource types...', 300]];
  if (firstRun) {
    list.push(
      ['Krita is running for the first time. Initialization will take some time.', 1300],
      ['Installing the resources from bundle /usr/share/krita/bundles/Krita_4_Default_Resources.bundle.', 1100],
      ['Installing the resources from bundle /usr/share/krita/bundles/RGBA_brushes.bundle.', 500],
      ['Initializing the resources.', 700]
    );
  }
  list.push(['Loading plugins...', 650], ['Loading resources...', firstRun ? 900 : 700], ['Loading Main Window...', 650], ['Launching...', 450]);
  return list;
}

export function showKritaSplash(onDone) {
  if (active) return;
  let firstRun = true;
  try { firstRun = localStorage.getItem(FIRST_RUN_KEY) !== '1'; } catch {}

  const splash = document.createElement('div');
  splash.className = 'krita-splash';
  splash.setAttribute('role', 'status');
  splash.setAttribute('aria-label', 'Krita is starting');
  splash.innerHTML =
    '<img class="krita-splash-art" src="assets/krita/splash/splash-1920.jpg" alt="" draggable="false">' +
    '<img class="krita-splash-branding" src="' + BRANDING + '" alt="" draggable="false">' +
    '<img class="krita-splash-banner" src="' + kritaSplashResources['/splash/banner.svg'] + '" alt="Krita" draggable="false">' +
    '<div class="krita-splash-loading"><b>' + VERSION + '</b><i data-splash-text></i></div>' +
    '<div class="krita-splash-credit">Artwork by: Tyson Tan</div>';
  document.body.append(splash);
  document.body.classList.add('krita-launching');

  const text = splash.querySelector('[data-splash-text]');
  const queue = steps(firstRun);
  const timers = [];
  active = splash;

  const finish = () => {
    try { localStorage.setItem(FIRST_RUN_KEY, '1'); } catch {}
    text.textContent = '';
    onDone();
    // KisApplication shows the main window, then hides the splash a moment later.
    timers.push(setTimeout(() => {
      splash.remove();
      document.body.classList.remove('krita-launching');
      active = null;
    }, 180));
  };

  // Wait for the artwork so the splash never shows as an empty box.
  const art = splash.querySelector('.krita-splash-art');
  const start = () => {
    splash.classList.add('ready');
    let delay = 0;
    for (const [message, duration] of queue) {
      timers.push(setTimeout(() => { text.textContent = message; }, delay));
      delay += duration;
    }
    timers.push(setTimeout(finish, delay));
  };
  if (art.complete && art.naturalWidth) start();
  else {
    art.addEventListener('load', start, { once: true });
    art.addEventListener('error', start, { once: true });
  }
}
