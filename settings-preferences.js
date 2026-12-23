export const defaults = {
  theme: 'dark', accent: '#3daee9', animationSpeed: 3, singleClick: false, wobblyWindows: false,
  generalFont: 'Noto Sans', reducedMotion: false, runnerEnabled: true, searchSettings: true,
  titlebarAction: 'maximize', titleAlignment: 'center', clipboardAccess: true, splash: true, tapToOpen: true, locale: 'system', clockFormat: 'system', showDate: true,
  wifi: true, bluetooth: false, volume: 42, muted: false, brightness: 80, dnd: false, nightColor: false
};

const systemScheme = matchMedia('(prefers-color-scheme: dark)');
export function styleDesktop(settings) {
  const root = document.documentElement;
  root.dataset.plasmaTheme = settings.theme === 'automatic' ? (systemScheme.matches ? 'dark' : 'light') : settings.theme;
  const lightStylesheet = document.getElementById('breeze-light-theme');
  if (lightStylesheet) lightStylesheet.disabled = root.dataset.plasmaTheme !== 'light';
  root.style.setProperty('--plasma-accent', settings.accent);
  root.style.setProperty('--plasma-font', settings.generalFont === 'monospace' ? 'monospace' : '"' + settings.generalFont + '", sans-serif');
  root.style.setProperty('--plasma-speed', String(settings.reducedMotion ? 0 : [4, 2, 1.5, 1, .75, .5, 0][settings.animationSpeed]));
  root.dataset.plasmaSingleClick = String(settings.singleClick);
  root.dataset.plasmaRunner = String(settings.runnerEnabled);
  root.dataset.plasmaSearch = String(settings.searchSettings);
  root.dataset.plasmaQuiet = String(settings.dnd);
  root.dataset.plasmaTap = String(settings.tapToOpen);
  root.dataset.titleAlignment = settings.titleAlignment;
  const veil = document.querySelector('.display-adjustment');
  if (veil) {
    veil.style.background = settings.nightColor ? '#d88b47' : settings.brightness > defaults.brightness ? '#fff' : '#000';
    veil.style.opacity = String(Math.abs(defaults.brightness - settings.brightness) / (settings.brightness > defaults.brightness ? 300 : 130) + (settings.nightColor ? .12 : 0));
  }
  systemScheme.onchange = () => { if (settings.theme === 'automatic') styleDesktop(settings); };
}
