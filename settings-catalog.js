// The sidebar follows the parent categories in KDE's systemsettings repository.
const item = (id, label, icon, keywords = '') => ({ id, label, icon, keywords });
export const quick = item('quick', 'Quick Settings', 'preferences-desktop', 'home overview appearance');
export const groups = [
  ['Input & Output', [
    ['Mouse & Touchpad', [item('mouse', 'Mouse', 'preferences-desktop-mouse', 'pointer click files folders buttons'), item('touchpad','Touchpad','preferences-desktop-touchpad','tap touch pen files')]],
    ['Keyboard', [item('keyboard','Keyboard','preferences-desktop-keyboard','typing hardware input'), item('shortcuts', 'Shortcuts', 'preferences-desktop-keyboard-shortcut', 'keyboard keys krunner shortcut')]],
    [null, [item('sound', 'Sound', 'preferences-desktop-sound', 'audio speaker output volume mute')]],
    ['Display & Monitor', [item('display', 'Display Configuration', 'preferences-desktop-display-randr', 'screen monitor resolution brightness'), item('night', 'Night Light', 'redshift-status-on', 'night color warm screen')]],
    [null, [item('accessibility', 'Accessibility', 'preferences-desktop-accessibility', 'reduce motion animations')]]
  ]],
  ['Connected Devices', [
    [null, [item('bluetooth', 'Bluetooth', 'preferences-system-bluetooth', 'wireless devices pairing')]]
  ]],
  ['Networking', [
    ['Wi-Fi & Internet', [item('wifi', 'Wi-Fi & Networking', 'preferences-system-network', 'wifi wlan wireless internet connections')]]
  ]],
  ['Appearance & Style', [
    [null, [item('wallpaper', 'Wallpaper', 'preferences-desktop-wallpaper', 'desktop background image picture slideshow grid')]],
    ['Colors & Themes', [
      item('theme', 'Global Theme', 'preferences-desktop-theme-global', 'appearance breeze dark light automatic'),
      item('colors', 'Colors', 'preferences-desktop-color', 'accent highlight colour'),
      item('decorations', 'Window Decorations', 'preferences-desktop-theme-windowdecorations','titlebar buttons window borders'),
      item('icons', 'Icons', 'preferences-desktop-icons', 'folder desktop size labels'),
      item('cursors', 'Pointers', 'preferences-desktop-cursors', 'cursor pointer mouse sprite oxygen'),
      item('splash', 'Splash Screen', 'preferences-system-splash', 'boot startup login animation')
    ]],
    ['Text & Fonts', [item('fonts', 'Fonts', 'preferences-desktop-font', 'typeface text family')]],
    [null, [item('animations', 'Animations', 'preferences-desktop-animations', 'speed duration motion effects wobbly windows spring wobble')]]
  ]],
  ['Apps & Windows', [
    ['Default Applications', [item('apps','Default Applications','preferences-desktop-default-applications','file manager web browser terminal text editor')]],
    [null, [item('notifications', 'Notifications', 'preferences-desktop-notification-bell', 'do not disturb dnd alerts popups')]],
    ['Window Management', [item('windows', 'Window Behavior', 'preferences-system-windows', 'titlebar double click maximize minimize')]]
  ]],
  ['Workspace', [
    [null, [item('behavior', 'General Behavior', 'preferences-desktop', 'click files folders open select')]],
    ['Search', [item('search', 'Plasma Search', 'plasma-search', 'krunner launcher plugins results')]]
  ]],
  ['Security & Privacy', [['Application Permissions', [item('permissions','Application Permissions','preferences-security','browser clipboard access permission')]]]],
  ['Language & Time', [
    [null, [item('region','Region & Language','preferences-desktop-locale','regional date number locale formats')]],
    [null, [item('clock', 'Date & Time', 'preferences-system-time', 'clock time format 24 hour')]]
  ]],
  ['System', [
    [null, [item('about', 'About this System', 'ktip', 'information version plasma desktop kde')]],
    [null, [item('power', 'Power Management', 'preferences-system-power-management', 'battery energy brightness')]],
    [null, [item('users', 'Users', 'preferences-system-users', 'account plasma user home')]],
    ['Session', [item('locations','Locations','system-file-manager','desktop documents downloads pictures music videos home folders paths')]]
  ]]
];
export const pages = [quick, ...groups.flatMap(([, entries]) => entries.flatMap(([, children]) => children))];
export function searchPages(query) {
  const normalize = text => text.toLowerCase().replace(/[-‐‑]/g, '');
  const words = normalize(query).trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const matches = [];
  for (const [group, entries] of groups) {
    for (const [category, children] of entries) {
      for (const page of children) {
        const label = normalize(page.label);
        const terms = normalize([page.id, page.keywords, group, category, label].join(' '));
        if (words.every(word => terms.includes(word))) matches.push({ page, score: words.filter(word => label.includes(word)).length });
      }
    }
  }
  if (words.every(word => normalize(quick.label + ' ' + quick.keywords).includes(word))) matches.push({page: quick, score: 1});
  return matches.sort((a, b) => b.score - a.score).map(result => result.page);
}
export const iconUrl = page => 'assets/breeze/settings/' + page.icon + '.svg';
