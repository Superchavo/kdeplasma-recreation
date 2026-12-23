// Gwenview — KDE's image viewer. Browse mode (thumbnail grid) and View mode (zoomable image),
// following Gwenview 25.x: Browse/View toolbar, Folders/Information sidebar, zoom bar, thumbnail strip.
import { KDE_WALLPAPERS } from './wallpaper-catalog.js';
import { readImages } from './image-files.js';

const ICON = 'assets/gwenview/gwenview.svg';
const ic = (name) => '<img class="gv-ic" src="assets/gwenview/' + name + '.svg" alt="">';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ZOOMS = [0.1, 0.25, 0.33, 0.5, 0.67, 1, 1.5, 2, 3, 4, 6, 8];

function folders() {
  const pictures = Object.entries(readImages()).filter(([p]) => p.startsWith('/home/plasma/Pictures/'))
    .map(([path, src]) => ({ name: path.split('/').pop(), src, path }));
  const wallpapers = KDE_WALLPAPERS.map((w) => ({ name: w.id + '.webp', src: w.image, path: '/usr/share/wallpapers/' + w.id + '.webp', author: w.author }));
  return [
    { id: 'pictures', label: 'Pictures', crumbs: ['plasma', 'Pictures'], items: pictures },
    { id: 'wallpapers', label: 'Wallpapers', crumbs: ['/', 'usr', 'share', 'wallpapers'], items: wallpapers }
  ];
}

export const gwenviewApp = {
  title: 'Gwenview',
  icon: ICON,
  render: () => '<section class="gwenview" tabindex="-1" data-mode="browse">'
    + '<div class="gv-toolbar">'
    + '<button type="button" data-gv="browse" aria-pressed="true">' + ic('view-list-icons') + 'Browse</button>'
    + '<button type="button" data-gv="view" aria-pressed="false">' + ic('view-fullscreen') + 'View</button>'
    + '<span class="gv-sep"></span>'
    + '<button type="button" data-gv="prev" title="Previous (Backspace)">' + ic('go-previous') + 'Previous</button>'
    + '<button type="button" data-gv="next" title="Next (Space)">' + ic('go-next') + 'Next</button>'
    + '<span class="gv-sep"></span>'
    + '<button type="button" data-gv="rotl" title="Rotate Left (Ctrl+L)">' + ic('object-rotate-left') + '<span>Rotate Left</span></button>'
    + '<button type="button" data-gv="rotr" title="Rotate Right (Ctrl+R)">' + ic('object-rotate-right') + '<span>Rotate Right</span></button>'
    + '<span class="gv-spacer"></span>'
    + '<button type="button" data-gv="full" title="Full Screen (F11)">' + ic('view-fullscreen') + '<span>Full Screen</span></button>'
    + '</div>'
    + '<div class="gv-body"><aside class="gv-sidebar"><div class="gv-tabs" role="tablist"><button type="button" role="tab" data-gv-tab="folders" aria-selected="true">Folders</button><button type="button" role="tab" data-gv-tab="info" aria-selected="false">Information</button></div><div class="gv-side-content"></div></aside>'
    + '<main class="gv-main"><nav class="gv-crumbs" aria-label="Location"></nav><div class="gv-grid" role="listbox" aria-label="Images"></div>'
    + '<div class="gv-viewer"><div class="gv-stage"><img class="gv-image" alt="" draggable="false"></div><div class="gv-strip"></div></div>'
    + '<footer class="gv-status"></footer></main></div>'
    + '</section>',
  mount(element, shell) {
    const root = element.querySelector('.gwenview');
    const grid = root.querySelector('.gv-grid');
    const crumbs = root.querySelector('.gv-crumbs');
    const side = root.querySelector('.gv-side-content');
    const stage = root.querySelector('.gv-stage');
    const image = root.querySelector('.gv-image');
    const strip = root.querySelector('.gv-strip');
    const status = root.querySelector('.gv-status');
    let all = folders();
    let folder = all[0].items.length ? all[0] : all[1];
    let index = 0, mode = 'browse', tab = 'folders', thumbSize = 160;
    let zoom = 'fit', rotation = 0, panX = 0, panY = 0, fitScale = 1;
    const meta = new Map();
    const current = () => folder.items[index];

    function setTitle() {
      const name = mode === 'view' && current() ? current().name : folder.label;
      shell.setTitle?.(name + ' — Gwenview');
    }
    function renderSide() {
      root.querySelectorAll('[data-gv-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.gvTab === tab)));
      if (tab === 'folders') {
        side.innerHTML = '<div class="gv-places">' + all.map((f) => '<button type="button" data-gv-folder="' + f.id + '" ' + (f === folder ? 'aria-current="true"' : '') + '><img src="assets/gwenview/folder-pictures.svg" alt="">' + f.label + '</button>').join('') + '</div>';
        return;
      }
      const item = current();
      const m = item && meta.get(item.src);
      const rows = item ? [['Filename', item.name], ['Folder', item.path.replace(/\/[^/]+$/, '')], ['Type', /\.webp$/.test(item.name) ? 'WebP image' : /\.png$/i.test(item.name) ? 'PNG image' : /\.bmp$/i.test(item.name) ? 'BMP image' : 'JPEG image'], ['Dimensions', m ? m.w + '×' + m.h + ' (' + (m.w * m.h / 1e6).toFixed(1) + ' MP)' : '—'], item.author && ['Author', item.author]].filter(Boolean) : [];
      side.innerHTML = item ? '<h3>Meta Information</h3><dl>' + rows.map(([k, v]) => '<dt>' + k + '</dt><dd>' + esc(v) + '</dd>').join('') + '</dl>' : '<p class="gv-empty-side">No image selected</p>';
    }
    function renderBrowse() {
      crumbs.innerHTML = folder.crumbs.map((c, i) => '<span>' + esc(c) + '</span>' + (i < folder.crumbs.length - 1 ? '<i>›</i>' : '')).join('');
      grid.style.setProperty('--gv-thumb', thumbSize + 'px');
      grid.innerHTML = folder.items.length ? folder.items.map((it, i) => '<button type="button" role="option" class="gv-thumb" data-gv-index="' + i + '" aria-selected="' + (i === index) + '"><span><img src="' + esc(it.src) + '" alt="" loading="lazy"></span><small>' + esc(it.name) + '</small></button>').join('')
        : '<p class="gv-empty">This folder is empty. Images you save in KolourPaint appear here.</p>';
    }
    function renderStrip() {
      strip.innerHTML = folder.items.map((it, i) => '<button type="button" data-gv-index="' + i + '" aria-selected="' + (i === index) + '"><img src="' + esc(it.src) + '" alt="" loading="lazy"></button>').join('');
      strip.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    }
    function renderStatus() {
      if (mode === 'browse') {
        status.innerHTML = '<span>' + folder.items.length + ' images</span><span class="gv-spacer"></span><label>' + ic('zoom-out') + '<input type="range" min="64" max="256" step="16" value="' + thumbSize + '" data-gv-thumbsize aria-label="Thumbnail size">' + ic('zoom-in') + '</label>';
        return;
      }
      const pct = Math.round(scale() * 100);
      status.innerHTML = '<span class="gv-spacer"></span><button type="button" data-gv-zoom="fit" aria-pressed="' + (zoom === 'fit') + '">Fit</button><button type="button" data-gv-zoom="fill" aria-pressed="' + (zoom === 'fill') + '">Fill</button><button type="button" data-gv-zoom="1" aria-pressed="' + (zoom === 1) + '">100%</button>'
        + '<label>' + ic('zoom-out') + '<input type="range" min="10" max="800" value="' + pct + '" data-gv-zoomslider aria-label="Zoom">' + ic('zoom-in') + '</label><span class="gv-pct">' + pct + '%</span>';
    }
    function scale() {
      const m = meta.get(current()?.src);
      if (!m) return 1;
      const r = stage.getBoundingClientRect();
      const turned = rotation % 180 !== 0;
      const w = turned ? m.h : m.w, h = turned ? m.w : m.h;
      fitScale = Math.min(r.width / w, r.height / h, 1);
      if (zoom === 'fit') return fitScale;
      if (zoom === 'fill') return Math.max(r.width / w, r.height / h);
      return zoom;
    }
    function layoutImage() {
      const m = meta.get(current()?.src);
      if (!m) return;
      const s = scale();
      if (zoom === 'fit') { panX = 0; panY = 0; }
      image.style.width = m.w * s + 'px';
      image.style.height = m.h * s + 'px';
      image.style.transform = 'translate(-50%,-50%) translate(' + panX + 'px,' + panY + 'px) rotate(' + rotation + 'deg)';
      const pct = Math.round(s * 100);
      const slider = status.querySelector('[data-gv-zoomslider]');
      if (slider) { slider.value = pct; status.querySelector('.gv-pct').textContent = pct + '%'; }
    }
    function loadCurrent() {
      const item = current();
      if (!item) { image.removeAttribute('src'); return; }
      image.src = item.src;
      image.alt = item.name;
      if (!meta.has(item.src)) {
        const probe = new Image();
        probe.onload = () => { meta.set(item.src, { w: probe.naturalWidth, h: probe.naturalHeight }); if (current() === item) { layoutImage(); renderStatus(); if (tab === 'info') renderSide(); } };
        probe.src = item.src;
      }
    }
    function render() {
      root.dataset.mode = mode;
      root.querySelector('[data-gv=browse]').setAttribute('aria-pressed', String(mode === 'browse'));
      root.querySelector('[data-gv=view]').setAttribute('aria-pressed', String(mode === 'view'));
      const none = !folder.items.length;
      ['prev', 'next', 'rotl', 'rotr', 'view'].forEach((a) => { root.querySelector('[data-gv=' + a + ']').disabled = none; });
      if (mode === 'browse') renderBrowse(); else { renderStrip(); loadCurrent(); }
      renderSide(); renderStatus(); setTitle();
      if (mode === 'view') layoutImage();
    }
    function go(i) {
      if (!folder.items.length) return;
      index = (i + folder.items.length) % folder.items.length;
      rotation = 0; zoom = 'fit'; panX = panY = 0;
      if (mode === 'view') { renderStrip(); loadCurrent(); renderStatus(); layoutImage(); setTitle(); if (tab === 'info') renderSide(); }
      else { grid.querySelectorAll('.gv-thumb').forEach((b) => b.setAttribute('aria-selected', String(Number(b.dataset.gvIndex) === index))); grid.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' }); if (tab === 'info') renderSide(); }
    }
    function setMode(next) { if (next === 'view' && !folder.items.length) return; mode = next; if (mode === 'browse') root.classList.remove('gv-full'); zoom = 'fit'; render(); root.focus({ preventScroll: true }); }
    function setZoom(z, anchor) {
      const before = scale();
      zoom = z === 'fit' || z === 'fill' ? z : Math.min(8, Math.max(0.1, z));
      const after = scale();
      if (anchor && zoom !== 'fit') { panX = anchor.x - (anchor.x - panX) * after / before; panY = anchor.y - (anchor.y - panY) * after / before; }
      renderStatus(); layoutImage();
    }
    const step = (dir) => { const s = scale(); const next = dir > 0 ? ZOOMS.find((z) => z > s + 0.001) : [...ZOOMS].reverse().find((z) => z < s - 0.001); setZoom(next ?? s); };

    root.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b || !root.contains(b)) return;
      const a = b.dataset.gv;
      if (a === 'browse' || a === 'view') setMode(a);
      else if (a === 'prev') go(index - 1);
      else if (a === 'next') go(index + 1);
      else if (a === 'rotl' || a === 'rotr') { if (mode === 'browse') setMode('view'); rotation = (rotation + (a === 'rotr' ? 90 : 270)) % 360; layoutImage(); renderStatus(); }
      else if (a === 'full') { if (mode === 'browse') setMode('view'); root.classList.toggle('gv-full'); requestAnimationFrame(layoutImage); }
      else if (b.dataset.gvTab) { tab = b.dataset.gvTab; renderSide(); }
      else if (b.dataset.gvFolder) { folder = all.find((f) => f.id === b.dataset.gvFolder); index = 0; mode = 'browse'; render(); }
      else if (b.dataset.gvZoom) setZoom(b.dataset.gvZoom === '1' ? 1 : b.dataset.gvZoom);
      else if (b.dataset.gvIndex) go(Number(b.dataset.gvIndex));
    });
    grid.addEventListener('dblclick', (e) => { const b = e.target.closest('[data-gv-index]'); if (b) { index = Number(b.dataset.gvIndex); setMode('view'); } });
    stage.addEventListener('dblclick', () => { root.classList.toggle('gv-full'); requestAnimationFrame(layoutImage); });
    root.addEventListener('input', (e) => {
      if (e.target.matches('[data-gv-thumbsize]')) { thumbSize = Number(e.target.value); grid.style.setProperty('--gv-thumb', thumbSize + 'px'); }
      if (e.target.matches('[data-gv-zoomslider]')) setZoom(Number(e.target.value) / 100);
    });
    stage.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey || zoom === 'fit') {
        const r = stage.getBoundingClientRect();
        const s = scale();
        setZoom(s * (e.deltaY < 0 ? 1.15 : 1 / 1.15), { x: e.clientX - r.left - r.width / 2, y: e.clientY - r.top - r.height / 2 });
      } else { panX -= e.deltaX; panY -= e.deltaY; layoutImage(); }
    }, { passive: false });
    let drag = null;
    stage.addEventListener('pointerdown', (e) => { if (e.button !== 0 || zoom === 'fit') return; drag = { x: e.clientX - panX, y: e.clientY - panY }; stage.setPointerCapture(e.pointerId); stage.classList.add('gv-grabbing'); });
    stage.addEventListener('pointermove', (e) => { if (!drag) return; panX = e.clientX - drag.x; panY = e.clientY - drag.y; layoutImage(); });
    const endDrag = () => { drag = null; stage.classList.remove('gv-grabbing'); };
    stage.addEventListener('pointerup', endDrag); stage.addEventListener('pointercancel', endDrag);
    root.addEventListener('keydown', (e) => {
      if (e.target.matches('input')) return;
      const k = e.key;
      if (k === 'ArrowRight' || k === ' ') { e.preventDefault(); go(index + 1); }
      else if (k === 'ArrowLeft' || k === 'Backspace') { e.preventDefault(); go(index - 1); }
      else if (k === 'Enter') { e.preventDefault(); setMode(mode === 'browse' ? 'view' : 'browse'); }
      else if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); if (root.classList.contains('gv-full')) { root.classList.remove('gv-full'); requestAnimationFrame(layoutImage); } else if (mode === 'view') setMode('browse'); }
      else if (k === 'F11') { e.preventDefault(); if (mode === 'browse') setMode('view'); root.classList.toggle('gv-full'); requestAnimationFrame(layoutImage); }
      else if (mode === 'view' && (k === '+' || k === '=')) { e.preventDefault(); step(1); }
      else if (mode === 'view' && k === '-') { e.preventDefault(); step(-1); }
      else if (mode === 'view' && (e.ctrlKey || e.metaKey) && (k === 'l' || k === 'r')) { e.preventDefault(); rotation = (rotation + (k === 'r' ? 90 : 270)) % 360; layoutImage(); renderStatus(); }
      else if (mode === 'view' && k.toLowerCase() === 'f' && !e.ctrlKey) { e.preventDefault(); setZoom('fit'); }
    });
    const observer = new ResizeObserver(() => { if (mode === 'view') layoutImage(); });
    observer.observe(stage);
    const onFiles = () => { const id = folder.id; all = folders(); folder = all.find((f) => f.id === id); index = Math.min(index, Math.max(0, folder.items.length - 1)); render(); };
    window.addEventListener('plasma:files-changed', onFiles);
    render();
    return () => { observer.disconnect(); window.removeEventListener('plasma:files-changed', onFiles); };
  }
};
