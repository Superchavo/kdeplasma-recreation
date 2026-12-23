export const CURSOR_ROLES = [
  { id: 'default', label: 'Default arrow', css: 'default' },
  { id: 'pointer', label: 'Link / hand', css: 'pointer' },
  { id: 'text', label: 'Text select', css: 'text' },
  { id: 'help', label: 'Help', css: 'help' },
  { id: 'crosshair', label: 'Precision / crosshair', css: 'crosshair' },
  { id: 'progress', label: 'Working', css: 'progress' },
  { id: 'wait', label: 'Busy / wait', css: 'wait' },
  { id: 'forbidden', label: 'Unavailable', css: 'forbidden' },
  { id: 'move', label: 'Move', css: 'move' },
  { id: 'center', label: 'Alternate', css: 'center' },
  { id: 'pencil', label: 'Handwriting', css: 'pencil' },
  { id: 'resize-ns', label: 'Resize vertical', css: 'ns' },
  { id: 'resize-ew', label: 'Resize horizontal', css: 'ew' },
  { id: 'resize-nwse', label: 'Resize diagonal 1', css: 'nwse' },
  { id: 'resize-nesw', label: 'Resize diagonal 2', css: 'nesw' }
];

export const CURSOR_THEMES = {
  'oxygen-zion': {
    name: 'Oxygen Zion',
    source: 'assets/cursors/oxygen-zion/',
    sprites: {
      default: 'Normal.cur', pointer: 'Link.cur', text: 'Text Select.cur', help: 'Help.cur', crosshair: 'Precision.cur',
      progress: 'Working.gif', wait: 'Busy.gif', forbidden: 'Unavailable.cur', move: 'Move.cur', center: 'Alternate.cur',
      pencil: 'Handwriting.cur', 'resize-ns': 'Vertical.cur', 'resize-ew': 'Horizontal.cur',
      'resize-nwse': 'Diagonal 1.cur', 'resize-nesw': 'Diagonal 2.cur'
    },
    hotspots: {
      default: [5,0], pointer: [9,1], text: [4,9], help: [0,0], crosshair: [7,7], progress: [5,0], wait: [5,0],
      forbidden: [0,0], move: [16,15], center: [12,0], pencil: [3,20], 'resize-ns': [11,11], 'resize-ew': [11,11],
      'resize-nwse': [11,11], 'resize-nesw': [11,11]
    },
    previews: {
      default: 'previews/Normal.png', pointer: 'previews/Link.png', text: 'previews/Text Select.png', help: 'previews/Help.png',
      crosshair: 'previews/Precision.png', progress: 'previews/Working.png', wait: 'previews/Busy.png', forbidden: 'previews/Unavailable.png',
      move: 'previews/Move.png', center: 'previews/Alternate.png', pencil: 'previews/Handwriting.png',
      'resize-ns': 'previews/Vertical.png', 'resize-ew': 'previews/Horizontal.png',
      'resize-nwse': 'previews/Diagonal 1.png', 'resize-nesw': 'previews/Diagonal 2.png'
    }
  },
  'breeze-plasma6': {
    name: 'Breeze Plasma 6',
    source: 'assets/cursors/breeze-plasma6/',
    sprites: {
      default: 'default.cur', pointer: 'pointer.cur', text: 'text.cur', help: 'help.cur', crosshair: 'crosshair.cur',
      progress: 'all-scroll.cur', wait: 'default.cur', forbidden: 'not-allowed.cur', move: 'all-scroll.cur', center: 'center_ptr.cur',
      pencil: 'pencil.cur', 'resize-ns': 'size_ver.cur', 'resize-ew': 'size_hor.cur',
      'resize-nwse': 'size_fdiag.cur', 'resize-nesw': 'size_bdiag.cur'
    },
    hotspots: {
      default: [16,16], pointer: [66,16], text: [66,62], help: [16,16], crosshair: [70,70], progress: [62,62], wait: [16,16],
      forbidden: [64,60], move: [62,62], center: [66,17], pencil: [12,116], 'resize-ns': [66,62], 'resize-ew': [66,62],
      'resize-nwse': [66,62], 'resize-nesw': [66,62]
    },
    previews: {}
  }
};
