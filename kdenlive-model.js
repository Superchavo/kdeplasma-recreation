// Kdenlive project model: profile, timecode, effects catalogue and the compositor that
// draws one timeline frame (tracks composited bottom-up, like MLT's automatic track compositing).
export const FPS = 25;
export const OUT_W = 1280, OUT_H = 720; // monitor / render canvas (HD 16:9)
export const STILL_FRAMES = 5 * FPS;    // Kdenlive's default image/color/title duration

export const tc = (f) => {
  f = Math.max(0, Math.round(f));
  const s = Math.floor(f / FPS);
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60, f % FPS].map((n) => String(n).padStart(2, '0')).join(':');
};

// Effects shown in the Effects tab, grouped by Kdenlive's categories.
export const EFFECTS = [
  { id: 'fadein', name: 'Fade from Black', kind: 'video', cat: 'Transform, Distort and Perspective', params: [{ key: 'dur', label: 'Duration', min: 1, max: 250, def: 25, unit: 'frames' }] },
  { id: 'fadeout', name: 'Fade to Black', kind: 'video', cat: 'Transform, Distort and Perspective', params: [{ key: 'dur', label: 'Duration', min: 1, max: 250, def: 25, unit: 'frames' }] },
  { id: 'blur', name: 'Box Blur', kind: 'video', cat: 'Blur and Sharpen', params: [{ key: 'r', label: 'Radius', min: 0, max: 30, def: 6, unit: 'px' }] },
  { id: 'brightness', name: 'Brightness', kind: 'video', cat: 'Color and Image correction', params: [{ key: 'v', label: 'Level', min: 0, max: 200, def: 130, unit: '%' }] },
  { id: 'contrast', name: 'Contrast', kind: 'video', cat: 'Color and Image correction', params: [{ key: 'v', label: 'Level', min: 0, max: 200, def: 140, unit: '%' }] },
  { id: 'saturation', name: 'Saturation', kind: 'video', cat: 'Color and Image correction', params: [{ key: 'v', label: 'Saturation', min: 0, max: 300, def: 160, unit: '%' }] },
  { id: 'greyscale', name: 'Greyscale', kind: 'video', cat: 'Color and Image correction', params: [] },
  { id: 'sepia', name: 'Sepia', kind: 'video', cat: 'Stylize', params: [{ key: 'v', label: 'Amount', min: 0, max: 100, def: 100, unit: '%' }] },
  { id: 'invert', name: 'Invert', kind: 'video', cat: 'Stylize', params: [] },
  { id: 'volume', name: 'Volume (keyframable)', kind: 'audio', cat: 'Volume and Dynamics', params: [{ key: 'v', label: 'Gain', min: 0, max: 300, def: 150, unit: '%' }] },
  { id: 'afadein', name: 'Fade in', kind: 'audio', cat: 'Volume and Dynamics', params: [{ key: 'dur', label: 'Duration', min: 1, max: 250, def: 25, unit: 'frames' }] },
  { id: 'afadeout', name: 'Fade out', kind: 'audio', cat: 'Volume and Dynamics', params: [{ key: 'dur', label: 'Duration', min: 1, max: 250, def: 25, unit: 'frames' }] }
];
export const effectDef = (id) => EFFECTS.find((e) => e.id === id);
export const newEffect = (id) => { const d = effectDef(id); return { id, on: true, p: Object.fromEntries(d.params.map((p) => [p.key, p.def])) }; };

export function newProject() {
  return {
    bin: [], clips: [], nextId: 1,
    tracks: [
      { id: 'V2', kind: 'video', off: false, locked: false },
      { id: 'V1', kind: 'video', off: false, locked: false },
      { id: 'A1', kind: 'audio', off: false, locked: false },
      { id: 'A2', kind: 'audio', off: false, locked: false }
    ]
  };
}

export const len = (c) => c.out - c.in;
export const end = (c) => c.start + len(c);
export const projectEnd = (p) => p.clips.reduce((m, c) => Math.max(m, end(c)), 0);
export const trackOf = (p, c) => p.tracks.find((t) => t.id === c.track);
// Tracks ordered by distance from the video/audio boundary: V1/A1 = 0, V2/A2 = 1.
export const lane = (p, id) => { const t = p.tracks.find((x) => x.id === id); const same = p.tracks.filter((x) => x.kind === t.kind); const i = same.indexOf(t); return t.kind === 'video' ? same.length - 1 - i : i; };
export const trackAtLane = (p, kind, l) => { const same = p.tracks.filter((x) => x.kind === kind); return same[kind === 'video' ? same.length - 1 - l : l]; };

export function overlaps(p, list) {
  for (const a of list) {
    for (const b of p.clips) {
      if (b === a || list.includes(b) || b.track !== a.track) continue;
      if (a.start < end(b) && b.start < end(a)) return true;
    }
    for (const b of list) if (b !== a && b.track === a.track && a.start < end(b) && b.start < end(a)) return true;
    if (a.start < 0) return true;
  }
  return false;
}

// Fade/volume factor for a clip at a project frame.
function fadeFactor(clip, frame, inId, outId) {
  let k = 1;
  const local = frame - clip.start, rest = end(clip) - frame;
  for (const e of clip.fx) {
    if (!e.on) continue;
    if (e.id === inId) k *= Math.min(1, local / e.p.dur);
    if (e.id === outId) k *= Math.min(1, rest / e.p.dur);
  }
  return Math.max(0, k);
}
export function audioGain(clip, frame) {
  let g = fadeFactor(clip, frame, 'afadein', 'afadeout');
  for (const e of clip.fx) if (e.on && e.id === 'volume') g *= e.p.v / 100;
  return g;
}
function cssFilter(clip) {
  const parts = [];
  for (const e of clip.fx) {
    if (!e.on) continue;
    if (e.id === 'blur' && e.p.r > 0) parts.push('blur(' + e.p.r * OUT_H / 720 + 'px)');
    if (e.id === 'brightness') parts.push('brightness(' + e.p.v + '%)');
    if (e.id === 'contrast') parts.push('contrast(' + e.p.v + '%)');
    if (e.id === 'saturation') parts.push('saturate(' + e.p.v + '%)');
    if (e.id === 'greyscale') parts.push('grayscale(1)');
    if (e.id === 'sepia') parts.push('sepia(' + e.p.v + '%)');
    if (e.id === 'invert') parts.push('invert(1)');
  }
  return parts.join(' ') || 'none';
}

// Draw a bin source (no effects) letterboxed into w×h.
export function drawSource(ctx, item, source, w, h) {
  if (item.type === 'color') { ctx.fillStyle = item.color; ctx.fillRect(0, 0, w, h); return; }
  if (item.type === 'title') { drawTitle(ctx, item, w, h); return; }
  const sw = source?.videoWidth || source?.naturalWidth, sh = source?.videoHeight || source?.naturalHeight;
  if (!sw || !sh || (source.readyState !== undefined && source.readyState < 2)) return;
  const s = Math.min(w / sw, h / sh), dw = sw * s, dh = sh * s;
  ctx.drawImage(source, (w - dw) / 2, (h - dh) / 2, dw, dh);
}
function drawTitle(ctx, item, w, h) {
  const size = item.size * h / 1080;
  ctx.save();
  ctx.font = '600 ' + size + 'px "Noto Sans", "Segoe UI", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const lines = String(item.text || '').split('\n');
  const y0 = h / 2 - (lines.length - 1) * size * 0.6;
  ctx.shadowColor = 'rgba(0,0,0,.65)'; ctx.shadowBlur = size * 0.12; ctx.shadowOffsetY = size * 0.04;
  ctx.fillStyle = item.textColor;
  lines.forEach((l, i) => ctx.fillText(l, w / 2, y0 + i * size * 1.2));
  ctx.restore();
}

let layer = null;
function layerFor(w, h) { if (!layer) layer = document.createElement('canvas'); if (layer.width !== w || layer.height !== h) { layer.width = w; layer.height = h; } return layer; }

// Composite the project at `frame`. sourceFor(clip) returns the <video>/<img> to draw.
export function drawFrame(ctx, p, frame, sourceFor) {
  const w = ctx.canvas.width, h = ctx.canvas.height;
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
  const videoTracks = p.tracks.filter((t) => t.kind === 'video').reverse(); // V1 first, upper tracks on top
  for (const t of videoTracks) {
    if (t.off) continue;
    const clip = p.clips.find((c) => c.track === t.id && frame >= c.start && frame < end(c));
    if (!clip) continue;
    const item = p.bin.find((b) => b.id === clip.bin);
    if (!item) continue;
    const L = layerFor(w, h), lc = L.getContext('2d');
    lc.clearRect(0, 0, w, h);
    lc.filter = cssFilter(clip);
    drawSource(lc, item, sourceFor(clip, item), w, h);
    lc.filter = 'none';
    const k = fadeFactor(clip, frame, 'fadein', 'fadeout');
    if (k < 1) { lc.globalCompositeOperation = 'source-atop'; lc.fillStyle = 'rgba(0,0,0,' + (1 - k) + ')'; lc.fillRect(0, 0, w, h); lc.globalCompositeOperation = 'source-over'; }
    ctx.drawImage(L, 0, 0);
  }
}
