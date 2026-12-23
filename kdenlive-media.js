// Kdenlive media: probing imported files, thumbnails, waveforms, and the per-clip
// <video>/<img> elements plus the Web Audio graph used for playback and rendering.
import { FPS, STILL_FRAMES } from './kdenlive-model.js';

const kindOf = (file) => file.type.startsWith('video/') ? 'video' : file.type.startsWith('audio/') ? 'audio' : file.type.startsWith('image/') ? 'image' : /\.(mp4|webm|mkv|mov|ogv|m4v)$/i.test(file.name) ? 'video' : /\.(mp3|wav|ogg|oga|flac|m4a|aac|opus)$/i.test(file.name) ? 'audio' : /\.(png|jpe?g|gif|webp|bmp|svg|avif)$/i.test(file.name) ? 'image' : null;

const once = (el, ok, bad = 'error') => new Promise((resolve, reject) => { el.addEventListener(ok, resolve, { once: true }); el.addEventListener(bad, () => reject(new Error('unsupported')), { once: true }); });

function thumbFrom(source, sw, sh) {
  const c = document.createElement('canvas'); c.height = 54; c.width = Math.max(1, Math.round(54 * sw / sh));
  c.getContext('2d').drawImage(source, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.7);
}

async function waveform(blob) {
  if (blob.size > 200 * 1024 * 1024) return null;
  try {
    const AC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const ac = new AC(1, 1, 44100);
    const buf = await ac.decodeAudioData(await blob.arrayBuffer());
    const data = buf.getChannelData(0), n = 400, step = Math.max(1, Math.floor(data.length / n)), peaks = [];
    for (let i = 0; i < n; i++) { let m = 0; for (let j = i * step, e = Math.min(data.length, j + step); j < e; j += 8) m = Math.max(m, Math.abs(data[j])); peaks.push(Math.round(m * 100) / 100); }
    return peaks;
  } catch { return null; }
}

// Returns a bin item (without id) or throws for files the browser can't play.
export async function probeFile(file) {
  const type = kindOf(file);
  if (!type) throw new Error('unsupported');
  const src = URL.createObjectURL(file);
  const item = { type, name: file.name, src, frames: STILL_FRAMES, w: 0, h: 0, thumb: null, peaks: null, hasAudio: type === 'audio', zoneIn: 0, zoneOut: 0 };
  try {
    if (type === 'image') {
      const img = new Image(); img.src = src; await once(img, 'load');
      item.w = img.naturalWidth; item.h = img.naturalHeight; item.thumb = thumbFrom(img, item.w || 16, item.h || 9);
    } else {
      const el = document.createElement(type === 'video' ? 'video' : 'audio');
      el.preload = 'auto'; el.muted = true; el.src = src;
      await once(el, 'loadeddata');
      if (!isFinite(el.duration)) { el.currentTime = 1e9; await once(el, 'seeked'); }
      item.frames = Math.max(1, Math.round(el.duration * FPS));
      if (type === 'video') {
        item.w = el.videoWidth; item.h = el.videoHeight;
        el.currentTime = Math.min(el.duration / 3, 1); await once(el, 'seeked');
        item.thumb = thumbFrom(el, item.w || 16, item.h || 9);
      }
      el.removeAttribute('src'); el.load();
      item.peaks = await waveform(file);
      if (type === 'video') item.hasAudio = !!item.peaks && item.peaks.some((v) => v > 0.01);
    }
  } catch (e) { URL.revokeObjectURL(src); throw e; }
  item.zoneOut = item.frames;
  return item;
}

export function stillItem(src, name) {
  return new Promise((resolve, reject) => {
    const img = new Image(); img.onload = () => resolve({ type: 'image', name, src, frames: STILL_FRAMES, w: img.naturalWidth, h: img.naturalHeight, thumb: thumbFrom(img, img.naturalWidth, img.naturalHeight), peaks: null, hasAudio: false, zoneIn: 0, zoneOut: STILL_FRAMES });
    img.onerror = reject; img.src = src;
  });
}

// One element per timeline clip (so the same source can play twice), one <img> per bin image.
export function createMediaPool(onFrameReady) {
  const els = new Map(), imgs = new Map();
  let ac = null, master = null, recordDest = null;
  const gains = new Map();
  function route(id, el) {
    if (!ac || gains.has(id)) return;
    try { const src = ac.createMediaElementSource(el), g = ac.createGain(); src.connect(g).connect(master); gains.set(id, g); } catch {}
  }
  return {
    image(item) {
      let img = imgs.get(item.id);
      if (!img) { img = new Image(); img.onload = onFrameReady; img.src = item.src; imgs.set(item.id, img); }
      return img;
    },
    element(clip, item, role) {
      const key = clip.id;
      let el = els.get(key);
      if (!el || el.dataset.src !== item.src) {
        el?.pause();
        el = document.createElement(item.type === 'audio' ? 'audio' : 'video');
        el.preload = 'auto'; el.playsInline = true; el.src = item.src; el.dataset.src = item.src;
        el.muted = role === 'picture';
        el.addEventListener('seeked', onFrameReady); el.addEventListener('loadeddata', onFrameReady);
        els.set(key, el); gains.delete(key);
        if (role === 'sound') route(key, el);
      }
      return el;
    },
    // Create the AudioContext on a user gesture; reroute existing sound elements through it.
    audio() {
      if (!ac) {
        const AC = window.AudioContext || window.webkitAudioContext;
        ac = new AC(); master = ac.createGain(); master.connect(ac.destination);
        recordDest = ac.createMediaStreamDestination(); master.connect(recordDest);
        for (const [id, el] of els) if (!el.muted) route(id, el);
      }
      if (ac.state === 'suspended') ac.resume();
      return { ac, stream: recordDest.stream };
    },
    setGain(id, v) { const g = gains.get(id); if (g) g.gain.value = v; else { const el = els.get(id); if (el && !el.muted) el.volume = Math.max(0, Math.min(1, v)); } },
    all: () => els,
    drop(id) { const el = els.get(id); if (el) { el.pause(); el.removeAttribute('src'); el.load(); els.delete(id); gains.delete(id); } },
    pauseAll() { for (const el of els.values()) if (!el.paused) el.pause(); },
    dispose() { for (const id of [...els.keys()]) this.drop(id); imgs.clear(); ac?.close(); }
  };
}
