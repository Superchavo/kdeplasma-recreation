// Kdenlive static markup: menus, icons and the window layout (Editing workspace).
export const ICON = 'assets/kde/applications/org.kde.kdenlive.svg';
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const ic = (name, cls = '') => '<img class="kd-ic ' + cls + '" src="assets/kdenlive/' + name + '.svg" alt="">';
const btn = (act, icon, title, extra = '') => '<button type="button" data-kd="' + act + '" title="' + esc(title) + '" aria-label="' + esc(title) + '" ' + extra + '>' + ic(icon) + '</button>';

// [label, shortcut, action] — '-' is a separator.
export const MENUS = {
  File: [['New', 'Ctrl+N', 'new'], '-', ['Render…', 'Ctrl+Return', 'render'], '-', ['Quit', 'Ctrl+Q', 'quit']],
  Edit: [['Undo', 'Ctrl+Z', 'undo'], ['Redo', 'Ctrl+Shift+Z', 'redo'], '-', ['Select All', 'Ctrl+A', 'select-all'], ['Delete Selected Item', 'Del', 'delete']],
  Project: [['Add Clip or Folder…', 'Ctrl+I', 'add-clip'], ['Add Color Clip…', '', 'add-color'], ['Add Title Clip…', '', 'add-title'], '-', ['Delete Clip', '', 'bin-delete']],
  Tool: [['Selection Tool', 'S', 'tool-select'], ['Razor Tool', 'X', 'tool-razor'], ['Spacer Tool', 'M', 'tool-spacer']],
  Timeline: [['Cut Clip', 'Shift+R', 'cut'], ['Insert Clip Zone in Timeline', 'V', 'insert'], '-', ['Group Clips', 'Ctrl+G', 'group'], ['Ungroup Clips', 'Ctrl+Shift+G', 'ungroup'], '-', ['Snap', '', 'snap'], ['Zoom In', 'Ctrl++', 'zoom-in'], ['Zoom Out', 'Ctrl+-', 'zoom-out']],
  Monitor: [['Play/Pause', 'Space', 'play'], ['Go to Project Start', 'Home', 'start'], ['Go to Project End', 'End', 'end'], '-', ['Set Zone In', 'I', 'zone-in'], ['Set Zone Out', 'O', 'zone-out']],
  Help: [['About Kdenlive', '', 'about']]
};

const monitor = (id, label) => '<section class="kd-monitor" data-mon="' + id + '"><div class="kd-dock-title">' + label + '</div>'
  + '<div class="kd-screen"><canvas width="' + (id === 'project' ? 1280 : 640) + '" height="' + (id === 'project' ? 720 : 360) + '"></canvas><span class="kd-screen-label"></span></div>'
  + '<div class="kd-mon-ruler"><div class="kd-mon-zone"></div><div class="kd-mon-head"></div></div>'
  + '<div class="kd-mon-bar">'
  + (id === 'clip' ? btn('zone-in', 'go-first', 'Set Zone In (I)') + btn('zone-out', 'go-last', 'Set Zone Out (O)') : btn('start', 'go-first', 'Go to Project Start (Home)'))
  + '<span class="kd-spacer"></span>' + btn('prev', 'media-skip-backward', 'Back one frame (Left)') + btn('play', 'media-playback-start', 'Play (Space)') + btn('next', 'media-skip-forward', 'Forward one frame (Right)') + '<span class="kd-spacer"></span>'
  + (id === 'project' ? btn('end', 'go-last', 'Go to Project End (End)') : '')
  + '<span class="kd-tc"></span></div></section>';

export const layout = () => '<section class="kdenlive" tabindex="-1">'
  + '<nav class="kd-menubar">' + Object.keys(MENUS).map((m) => '<button type="button" data-kd-menu="' + m + '">' + m + '</button>').join('') + '</nav>'
  + '<div class="kd-menu-pop" role="menu" hidden></div>'
  + '<div class="kd-top">'
  + '<section class="kd-dock"><div class="kd-tabs" role="tablist">'
  + [['bin', 'Project Bin'], ['effects', 'Effects'], ['stack', 'Effect/Composition Stack'], ['history', 'Undo History']].map(([id, l], i) => '<button type="button" role="tab" data-kd-tab="' + id + '" aria-selected="' + (i === 0) + '">' + l + '</button>').join('')
  + '</div>'
  + '<div class="kd-panel" data-panel="bin"><div class="kd-bin-tools">' + btn('add-clip', 'list-add', 'Add Clip or Folder…') + btn('add-color', 'kdenlive-add-color-clip', 'Add Color Clip…') + btn('add-title', 'kdenlive-add-text-clip', 'Add Title Clip…') + btn('bin-delete', 'edit-delete', 'Delete Clip') + '<input type="search" data-kd-search="bin" placeholder="Search…" aria-label="Search the project bin"></div><div class="kd-bin-head">Name</div><div class="kd-bin" role="listbox" aria-label="Project Bin"></div></div>'
  + '<div class="kd-panel" data-panel="effects" hidden><div class="kd-bin-tools"><input type="search" data-kd-search="effects" placeholder="Search…" aria-label="Search effects"></div><div class="kd-effects"></div></div>'
  + '<div class="kd-panel" data-panel="stack" hidden><div class="kd-stack"></div></div>'
  + '<div class="kd-panel" data-panel="history" hidden><div class="kd-history"></div></div>'
  + '</section>'
  + monitor('clip', 'Clip Monitor') + monitor('project', 'Project Monitor')
  + '</div>'
  + '<div class="kd-tl-tools">'
  + btn('tool-select', 'cursor-arrow', 'Selection Tool (S)') + btn('tool-razor', 'edit-cut', 'Razor Tool (X)') + btn('tool-spacer', 'distribute-horizontal-x', 'Spacer Tool (M)')
  + '<span class="kd-sep"></span>' + btn('snap', 'snap', 'Snap') + '<span class="kd-sep"></span>'
  + '<span class="kd-tl-tc"></span><span class="kd-spacer"></span>'
  + btn('render', 'media-record', 'Render… (Ctrl+Return)') + '<span class="kd-sep"></span>'
  + btn('zoom-out', 'zoom-out', 'Zoom Out') + '<input type="range" class="kd-zoom" min="0" max="100" value="45" aria-label="Timeline zoom">' + btn('zoom-in', 'zoom-in', 'Zoom In')
  + '</div>'
  + '<div class="kd-timeline"><div class="kd-tl-heads"></div><div class="kd-tl-scroll"><div class="kd-tl-inner"><div class="kd-ruler"></div><div class="kd-tracks"></div><div class="kd-playhead"></div></div></div></div>'
  + '<footer class="kd-status"><span class="kd-hint"></span><span class="kd-spacer"></span><span class="kd-profile">HD 1080p 25 fps</span></footer>'
  + '<dialog class="kd-dialog"></dialog>'
  + '<input type="file" class="kd-file" multiple accept="video/*,audio/*,image/*" hidden>'
  + '</section>';
