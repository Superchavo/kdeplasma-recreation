import { pages, iconUrl } from './settings-catalog.js';
import { wallpapers } from './settings-wallpaper.js';
import { escapeHTML as esc } from './virtual-files.js';

export const icon = page => '<img class="ss-icon" src="' + iconUrl(page) + '" alt="">';
const byId = id => pages.find(p => p.id === id);
const section = (name, html) => '<section class="ss-block"><h3>' + name + '</h3>' + html + '</section>';
const row = (label, value) => '<div class="ss-row"><span>' + label + '</span><div>' + value + '</div></div>';
const jump = id => '<button data-page="' + id + '" class="ss-link">' + icon(byId(id)) + byId(id).label + '</button>';
const linkGrid = ids => '<div class="ss-links">' + ids.map(jump).join('') + '</div>';
const check = (s, key, label) => '<label class="ss-check"><input type="checkbox" data-pref="' + key + '"' + (s[key] ? ' checked' : '') + '>' + label + '</label>';
const select = (s, key, label, options) => row(label, '<select aria-label="' + label + '" data-pref="' + key + '">' + options.map(([val, text]) => '<option value="' + val + '"' + (String(s[key]) === String(val) ? ' selected' : '') + '>' + text + '</option>').join('') + '</select>');
const slider = (s, key, label, min, max, ends) => '<div class="ss-slider"><input type="range" aria-label="' + label + '" data-pref="' + key + '" min="' + min + '" max="' + max + '" value="' + s[key] + '">' + (ends ? '<div><span>Slow</span><span>Instant</span></div>' : '<output>' + s[key] + '%</output>') + '</div>';
const device = (id, name, info) => '<div class="ss-device">' + icon(byId(id)) + '<div><strong>' + name + '</strong><small>' + info + '</small></div></div>';
const themeCards = s => '<div class="ss-themes">' + [['light','Breeze'],['dark','Breeze Dark'],['automatic','Automatic']].map(([value,label]) => '<button class="ss-theme" data-choice="theme" data-value="' + value + '" aria-pressed="' + (s.theme === value) + '"><span class="ss-theme-image"><img src="assets/settings/' + (value === 'dark' ? 'breeze-dark' : 'breeze') + '.webp" alt="">' + (value === 'automatic' ? '<img class="ss-split" src="assets/settings/breeze-dark.webp" alt="">' : '') + '</span><span class="ss-theme-name"><i></i>' + label + '</span></button>').join('') + '</div>';
const clickOptions = s => '<div class="ss-choices">' + [[false,'Selects them','Open by double-clicking instead'],[true,'Opens them','Use Ctrl+click to select multiple items']].map(([value, label, hint]) => '<label><input type="radio" name="click-mode" data-pref="singleClick" value="' + value + '"' + (s.singleClick === value ? ' checked' : '') + '><span>' + label + '<small>' + hint + '</small></span></label>').join('') + '</div>';
const speed = s => slider(s, 'animationSpeed', 'Animation speed', 0, 6, true);
const folderLink = '<button class="ss-link" data-folder-settings>Configure Desktop and Wallpaper…</button>';

function wallpaperPage(s) {
  const choices = s.wallpaperUrl ? [{ id:'custom', name:s.wallpaperName || 'Custom image', image:s.wallpaperUrl, author:'Added image' }, ...wallpapers] : wallpapers;
  return select(s,'wallpaperType','Wallpaper type',[['image','Image'],['color','Plain Color'],['slideshow','Slideshow']])
    + (s.wallpaperType === 'color' ? row('Color', '<input type="color" data-pref="solidColor" aria-label="Wallpaper color" value="' + esc(s.solidColor) + '">') :
      select(s,'wallpaperFit','Positioning',[['cover','Scaled and Cropped'],['scaled','Scaled'],['keep','Scaled, Keep Proportions'],['centered','Centered'],['tiled','Tiled']])
      + '<div class="ss-wall-tools"><label class="ss-link">Add Image…<input type="file" data-wall-file accept="image/*"></label></div><div class="ss-wallpapers">' + choices.map(w => '<button data-choice="wallpaper" data-value="' + w.id + '" aria-pressed="' + (w.id === s.wallpaper) + '"><img loading="lazy" src="' + esc(w.image) + '" alt=""><strong>' + esc(w.name) + '</strong><small>' + esc(w.author) + '</small></button>').join('') + '</div>') + folderLink;
}

export function renderPage(id, s, frequent) {
  switch (id) {
    case 'quick':
      return section('Theme', themeCards(s) + '<div class="ss-more">' + jump('wallpaper') + jump('theme') + '</div>')
        + section('Animation speed', speed(s))
        + section('Clicking files or folders', clickOptions(s))
        + section('Most used pages', linkGrid(frequent));
    case 'theme': return section('Global theme', themeCards(s)) + section('Appearance', linkGrid(['colors','wallpaper','cursors','icons']));
    case 'touchpad': return section('Tapping',check(s,'tapToOpen','Open files in Dolphin with a single touch or pen tap'));
    case 'keyboard': return section('Keyboard',device(id,'Browser keyboard','Input layout follows your device') + '<label class="ss-test-label">Test your input<input type="text" placeholder="Type here…" autocomplete="off"></label>') + section('Keyboard shortcuts',jump('shortcuts'));
    case 'decorations': return section('Breeze', '<div class="ss-title-preview" style="text-align:' + (s.titleAlignment === 'left' ? 'left' : 'center') + '">Window title</div>' + select(s,'titleAlignment','Title alignment',[['left','Left'],['center','Center']])) + section('Titlebar actions',jump('windows'));
    case 'splash': return section('Splash screen','<div class="ss-splash-preview"><img src="assets/ksplash/plasma.svg" alt="Breeze splash screen"><img class="ss-splash-busy" src="assets/ksplash/busywidget.svg" alt=""></div>' + check(s,'splash','Show Breeze splash screen after login'));
    case 'apps': return section('Default applications', [['Web browser','Firefox','browser'],['File manager','Dolphin','dolphin'],['Text editor','KWrite','kwrite'],['Terminal emulator','Konsole','konsole']].map(([label,name,app]) => row(label,'<button class="ss-link" data-open-app="' + app + '">' + name + ' ↗</button>')).join(''));
    case 'permissions': return section('Plasma desktop',check(s,'clipboardAccess','Allow the desktop and clipboard widget to read the clipboard') + '<p class="ss-note">Your browser may ask for permission when you choose Paste or Read clipboard.</p>');
    case 'power': return section('Power supply',device(id,'Battery · 86%','Simulated battery · Power supply connected')) + section('Display brightness', slider(s,'brightness','Display brightness',5,100));
    case 'locations': return section('Home folder',row('Home','/home/plasma') + ['Desktop','Documents','Downloads','Music','Pictures','Videos'].map(name => row(name,'<button class="ss-link" data-open-app="dolphin" data-path="/home/plasma/' + name + '">~/'+ name +' ↗</button>')).join(''));
    case 'region': {
      const locale = s.locale === 'system' ? undefined : s.locale;
      return section('Regional formats', select(s,'locale','Format',[['system','Browser default'],['en-US','English (United States)'],['en-GB','English (United Kingdom)'],['de-DE','Deutsch (Deutschland)'],['fr-FR','Français (France)'],['ja-JP','日本語 (日本)']])) + section('Examples',row('Date',new Intl.DateTimeFormat(locale,{dateStyle:'full'}).format(new Date())) + row('Numbers',new Intl.NumberFormat(locale).format(1234567.89)));
    }
    case 'wallpaper': return wallpaperPage(s);
    case 'mouse': case 'behavior': return section('Clicking files or folders', clickOptions(s)) + (id === 'mouse' ? section('Pointer appearance', jump('cursors')) : '');
    case 'animations': return section('Animation speed', speed(s)) + section('Desktop effects', check(s,'wobblyWindows','Wobbly Windows') + '<p class="ss-note">Let windows flex and spring back when you drag them. Disabled when reduced motion is enabled.</p>');
    case 'accessibility': return section('Visual assistance', check(s, 'reducedMotion', 'Reduce desktop animations')) + section('Appearance', linkGrid(['fonts','cursors','colors']));
    case 'sound': return section('Output devices', device(id, 'Built-in Audio Analog Stereo', 'Speakers · Default output') + row('Volume', slider(s,'volume','Output volume',0,100)) + check(s,'muted','Mute output'));
    case 'display': return section('Display arrangement', '<div class="ss-screen"><div>1</div><b>Built-in Screen</b></div>') + row('Resolution', window.innerWidth + ' × ' + window.innerHeight + ' (browser viewport)') + row('Brightness', slider(s, 'brightness','Brightness',5,100)) + section('Color temperature', jump('night'));
    case 'night': return section('Color temperature', check(s,'nightColor','Enable Night Light') + '<div class="ss-temperature" aria-hidden="true"></div>');
    case 'bluetooth': return section('Bluetooth adapter', check(s,'bluetooth','Enable Bluetooth')) + section('Devices', device(id, s.bluetooth ? 'No paired devices' : 'Bluetooth is off', 'Virtual Bluetooth adapter'));
    case 'wifi': return section('Wireless', check(s,'wifi','Enable Wi-Fi')) + section('Connections', device(id,'Plasma network',s.wifi ? 'Connected · Virtual wireless connection' : 'Disconnected'));
    case 'icons': return section('Desktop icons', device(id,'Breeze','Icon theme') + select(s,'iconSize','Icon size',[[32,'Small'],[48,'Medium'],[64,'Large']]) + select(s,'labelWidth','Label width',[['narrow','Narrow'],['medium','Medium'],['wide','Wide']]) + select(s,'sort','Sorting',[['manual','Manual'],['name','Name'],['date','Date'],['size','Size']])) + folderLink;
    case 'cursors': return section('Cursor theme', select(s,'cursorTheme','Theme',[['oxygen-zion','Oxygen Zion'],['breeze-plasma6','Breeze Plasma 6']]) + '<div class="ss-pointer-set">' + (s.cursorTheme === 'oxygen-zion' ? ['Normal','Link','Text Select','Precision','Move'].map(name => '<img src="assets/cursors/oxygen-zion/previews/' + name + '.png" alt="' + name + '">') : ['default','pointer','text','crosshair','all-scroll'].map(name => '<img src="assets/cursors/breeze-plasma6/' + name + '.cur" alt="' + name + '">')).join('') + '</div>') + folderLink;
    case 'colors': return section('Accent color','<div class="ss-swatches">' + [['#3daee9','Blue'],['#8e68d3','Purple'],['#cc5d91','Pink'],['#d46d46','Orange'],['#27ae80','Green'],['#218f98','Teal']].map(([value,label]) => '<button class="ss-swatch" style="--swatch:' + value + '" data-choice="accent" data-value="' + value + '" title="' + label + '" aria-label="' + label + '" aria-pressed="' + (s.accent === value) + '"></button>').join('') + '</div>' + row('Custom accent','<input type="color" aria-label="Custom accent" data-pref="accent" value="' + esc(s.accent) + '">'));
    case 'fonts': return section('Font', select(s,'generalFont','General',[['Noto Sans','Noto Sans'],['Arial','Arial'],['Georgia','Georgia'],['monospace','Monospace']]) + '<div class="ss-type" style="font-family:' + esc(s.generalFont) + '"><b>Aa</b><p>The quick brown fox jumps over the lazy dog.</p></div>');
    case 'shortcuts': return section('KRunner', check(s,'runnerEnabled','Enable the KRunner shortcut') + row('Activate KRunner','<kbd>Alt</kbd> + <kbd>Space</kbd> &nbsp; / &nbsp; <kbd>Alt</kbd> + <kbd>F2</kbd>')) + section('System Settings', row('Find a setting','<kbd>Ctrl</kbd> + <kbd>F</kbd>'));
    case 'search': return section('Search plugins', check(s,'searchSettings','Include System Settings pages in KRunner and the Application Launcher'));
    case 'windows': return section('Titlebar actions', select(s,'titlebarAction','Double-click',[['maximize','Maximize or restore'],['minimize','Minimize'],['nothing','Do nothing']]));
    case 'notifications': return section('Do Not Disturb',check(s,'dnd','Silence notification popups'));
    case 'clock': return section('Digital clock', select(s,'clockFormat','Time format',[['system','Regional default'],['12','12-hour clock'],['24','24-hour clock']]) + check(s,'showDate','Show date in the panel'));
    case 'users': return section('Current account','<div class="ss-account"><img src="assets/profile/konqi-avatar.png" alt=""><div><strong>plasma</strong><small>Local desktop account</small></div></div>' + row('Home folder','/home/plasma'));
    case 'about': return '<div class="ss-about"><img src="assets/breeze/plasma-logo-light.svg" alt=""><h2>KDE Plasma</h2></div>' + section('Software',row('Operating System','Fedora Linux 45 (simulated)') + row('Kernel version','7.2.15-300.fc45.x86_64') + row('systemd version','262') + row('KDE Plasma version','6.8.0 (simulated)') + row('Desktop session',document.documentElement.dataset.plasmaSession === 'x11' ? 'Plasma (X11, simulated)' : 'Plasma (Wayland, simulated)') + row('Graphics platform','Web'));
    default: return '';
  }
}
