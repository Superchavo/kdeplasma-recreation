// Kdenlive — KDE's video editor. Editing workspace: Project Bin / Effects / Effect Stack / Undo History,
// Clip Monitor, Project Monitor and a V2 V1 A1 A2 timeline with select, razor and spacer tools.
import { KDE_WALLPAPERS } from './wallpaper-catalog.js';
import { FPS, STILL_FRAMES, tc, EFFECTS, effectDef, newEffect, newProject, len, end, projectEnd, lane, trackAtLane, overlaps, drawFrame, drawSource, audioGain } from './kdenlive-model.js';
import { probeFile, stillItem, createMediaPool } from './kdenlive-media.js';
import { ICON, esc, ic, MENUS, layout } from './kdenlive-ui.js';

const ZOOM_MIN = 0.04, ZOOM_MAX = 24; // px per frame
const zoomFromSlider = (v) => ZOOM_MIN * Math.pow(ZOOM_MAX / ZOOM_MIN, v / 100);
const sliderFromZoom = (z) => Math.round(100 * Math.log(z / ZOOM_MIN) / Math.log(ZOOM_MAX / ZOOM_MIN));
const TRACK_H = { video: 50, audio: 42 };
const HINTS = { select: '<b>Click</b> to select, <b>Shift click</b> for multiple selection, <b>drag edges</b> to resize, <b>Ctrl+wheel</b> to zoom', razor: '<b>Click</b> on a clip to cut it, <b>Shift+R</b> cuts at the playhead', spacer: '<b>Drag</b> to move all clips after the click position' };

export const kdenliveApp = {
  title: 'Kdenlive',
  icon: ICON,
  render: layout,
  mount(element, shell) {
    const root = element.querySelector('.kdenlive');
    const $ = (s) => root.querySelector(s);
    const binEl = $('.kd-bin'), effectsEl = $('.kd-effects'), stackEl = $('.kd-stack'), historyEl = $('.kd-history');
    const heads = $('.kd-tl-heads'), scroller = $('.kd-tl-scroll'), inner = $('.kd-tl-inner'), ruler = $('.kd-ruler'), tracksEl = $('.kd-tracks'), playhead = $('.kd-playhead');
    const menuPop = $('.kd-menu-pop'), dialog = $('.kd-dialog'), fileInput = $('.kd-file');
    const clipMon = $('[data-mon=clip]'), projMon = $('[data-mon=project]');
    const projCanvas = projMon.querySelector('canvas'), projCtx = projCanvas.getContext('2d');
    const clipCanvas = clipMon.querySelector('canvas'), clipCtx = clipCanvas.getContext('2d');

    let p = newProject();
    let history = [], hIndex = -1, modified = false, disposed = false;
    let sel = new Set(), binSel = null, activeTrack = 'V1', tool = 'select', snap = true, zoom = zoomFromSlider(45);
    let pos = 0, playing = false, playT0 = 0, playF0 = 0, raf = 0, activeMon = 'project';
    let monPos = 0, monPlaying = false, monEl = null, monRaf = 0, binQuery = '', fxQuery = '';
    let render = null; // { recorder, chunks, name }
    const pool = createMediaPool(() => { if (!playing) drawProject(); drawClipMonitor(); });
    const clipById = (id) => p.clips.find((c) => c.id === id);
    const itemById = (id) => p.bin.find((b) => b.id === id);
    const trackById = (id) => p.tracks.find((t) => t.id === id);
    const members = (c) => c.group ? p.clips.filter((x) => x.group === c.group) : [c];
    const expanded = (ids) => [...new Set([...ids].map(clipById).filter(Boolean).flatMap(members))];
    const isStill = (item) => item && ['image', 'color', 'title'].includes(item.type);
    const status = (html) => { $('.kd-hint').innerHTML = html; };

    // ---------- history ----------
    function commit(label) {
      history = history.slice(0, hIndex + 1);
      history.push({ label, snap: structuredClone(p) });
      if (history.length > 120) history.shift();
      hIndex = history.length - 1;
      modified = label !== 'New Project';
      refresh();
    }
    function restore(i) {
      if (i < 0 || i >= history.length || i === hIndex) return;
      stop();
      p = structuredClone(history[i].snap); hIndex = i; modified = true;
      sel = new Set([...sel].filter(clipById)); if (binSel && !itemById(binSel)) binSel = null;
      for (const id of [...pool.all().keys()]) if (!clipById(id)) pool.drop(id);
      refresh(); loadMonitorSource();
    }
    function refresh() { renderBin(); renderStack(); renderHistory(); renderTimeline(); drawProject(); setTitle(); }
    const setTitle = () => shell.setTitle?.('Untitled' + (modified ? '*' : '') + ' / HD 1080p 25 fps — Kdenlive');

    // ---------- project bin ----------
    const typeIcon = (b) => b.thumb ? '<img class="kd-thumb" src="' + esc(b.thumb) + '" alt="">'
      : b.type === 'color' ? '<span class="kd-thumb kd-swatch" style="background:' + esc(b.color) + '"></span>'
      : b.type === 'title' ? '<span class="kd-thumb kd-thumb-title">' + ic('draw-text') + '</span>'
      : '<span class="kd-thumb kd-thumb-audio">' + ic('audio-volume-high') + '</span>';
    function renderBin() {
      const q = binQuery.toLowerCase();
      const items = p.bin.filter((b) => !q || b.name.toLowerCase().includes(q));
      binEl.innerHTML = items.length ? items.map((b) => '<div class="kd-bin-item" role="option" tabindex="-1" data-bin="' + b.id + '" aria-selected="' + (b.id === binSel) + '">' + typeIcon(b) + '<span><b>' + esc(b.name) + '</b><small>' + tc(b.frames) + (p.clips.some((c) => c.bin === b.id) ? ' [' + p.clips.filter((c) => c.bin === b.id && (trackById(c.track).kind === 'video' || b.type === 'audio')).length + ']' : '') + '</small></span></div>').join('')
        : '<p class="kd-empty">' + (q ? 'No clip matches “' + esc(binQuery) + '”.' : 'Drop files here or use <b>Add Clip or Folder…</b>') + '</p>';
    }
    async function addFiles(files) {
      let added = 0, failed = [];
      for (const f of files) {
        status('Loading clip <b>' + esc(f.name) + '</b>…');
        try { const item = await probeFile(f); if (disposed) return; item.id = p.nextId++; p.bin.push(item); binSel = item.id; added++; }
        catch { failed.push(f.name); }
      }
      if (added) { commit(added > 1 ? 'Add ' + added + ' clips' : 'Add clip'); loadMonitorSource(); }
      status(failed.length ? 'Cannot open file <b>' + esc(failed.join(', ')) + '</b>: unsupported format' : HINTS[tool]);
    }
    function deleteBinClip() {
      const item = itemById(binSel); if (!item) return;
      for (const c of p.clips.filter((c) => c.bin === item.id)) pool.drop(c.id);
      p.clips = p.clips.filter((c) => c.bin !== item.id); p.bin = p.bin.filter((b) => b !== item);
      sel = new Set([...sel].filter(clipById)); binSel = p.bin[0]?.id ?? null;
      commit('Delete clip'); loadMonitorSource();
    }

    // ---------- dialogs ----------
    function showDialog(title, body, okLabel, onOk, { cancel = true } = {}) {
      dialog.innerHTML = '<form method="dialog"><h2>' + esc(title) + '</h2><div class="kd-dlg-body">' + body + '</div><footer>' + (okLabel ? '<button type="submit" value="ok" class="kd-primary">' + esc(okLabel) + '</button>' : '') + (cancel ? '<button type="button" data-dlg="cancel">' + (okLabel ? 'Cancel' : 'Close') + '</button>' : '') + '</footer></form>';
      const form = dialog.querySelector('form');
      form.onsubmit = (e) => { e.preventDefault(); if (onOk?.(form) !== false) dialog.close(); };
      dialog.querySelector('[data-dlg=cancel]')?.addEventListener('click', () => dialog.close());
      if (!dialog.open) dialog.showModal();
      form.querySelector('input,textarea,select,button')?.focus();
      return form;
    }
    function colorDialog(item) {
      showDialog(item ? 'Clip Properties' : 'Color Clip', '<label>Name<input name="name" value="' + esc(item?.name || 'Color Clip') + '" required></label><label>Color<input type="color" name="color" value="' + (item?.color || '#000000') + '"></label><label>Duration (seconds)<input type="number" name="dur" min="0.04" step="0.04" value="' + ((item?.frames || STILL_FRAMES) / FPS) + '"></label>', 'OK', (f) => {
        const data = { name: f.name.value.trim() || 'Color Clip', color: f.color.value, frames: Math.max(1, Math.round(f.dur.value * FPS)) };
        if (item) Object.assign(item, data); else { const n = { id: p.nextId++, type: 'color', src: null, thumb: null, peaks: null, hasAudio: false, zoneIn: 0, ...data }; n.zoneOut = n.frames; p.bin.push(n); binSel = n.id; }
        commit(item ? 'Edit clip' : 'Add color clip'); loadMonitorSource();
      });
    }
    function titleDialog(item) {
      showDialog('Title Clip', '<label>Text<textarea name="text" rows="3" required>' + esc(item?.text || 'Title') + '</textarea></label><div class="kd-row"><label>Font size<input type="number" name="size" min="12" max="400" value="' + (item?.size || 110) + '"></label><label>Color<input type="color" name="color" value="' + (item?.textColor || '#ffffff') + '"></label><label>Duration (s)<input type="number" name="dur" min="0.04" step="0.04" value="' + ((item?.frames || STILL_FRAMES) / FPS) + '"></label></div>', item ? 'Update Title' : 'Create Title', (f) => {
        const text = f.text.value.trim() || 'Title';
        const data = { text, name: text.split('\n')[0].slice(0, 40), size: +f.size.value || 110, textColor: f.color.value, frames: Math.max(1, Math.round(f.dur.value * FPS)) };
        if (item) Object.assign(item, data); else { const n = { id: p.nextId++, type: 'title', src: null, thumb: null, peaks: null, hasAudio: false, zoneIn: 0, ...data }; n.zoneOut = n.frames; p.bin.push(n); binSel = n.id; }
        commit(item ? 'Edit title clip' : 'Add title clip'); loadMonitorSource();
      });
    }
    const about = () => showDialog('About Kdenlive', '<div class="kd-about"><img src="' + ICON + '" alt=""><div><h3>Kdenlive</h3><p>Version 25.04.3</p><p>An open source video editor.<br>The Kdenlive Team</p><p><small>Using KDE Frameworks 6.16.0, Qt 6.9.1 (built against 6.9.1), MLT 7.32.0</small></p></div></div>', null, null);

    // ---------- clip monitor ----------
    function loadMonitorSource() {
      stopMonitor();
      if (monEl) { monEl.removeAttribute('src'); monEl.load(); monEl = null; }
      const item = itemById(binSel);
      monPos = item ? item.zoneIn || 0 : 0;
      if (item && (item.type === 'video' || item.type === 'audio')) {
        monEl = document.createElement(item.type); monEl.preload = 'auto'; monEl.src = item.src;
        monEl.addEventListener('seeked', drawClipMonitor); monEl.addEventListener('loadeddata', () => { monEl.currentTime = monPos / FPS; });
      }
      drawClipMonitor();
    }
    function drawClipMonitor() {
      const item = itemById(binSel), w = clipCanvas.width, h = clipCanvas.height;
      clipCtx.fillStyle = '#000'; clipCtx.fillRect(0, 0, w, h);
      clipMon.querySelector('.kd-screen-label').textContent = item?.name || '';
      if (item) {
        if (item.type === 'audio') drawWave(clipCtx, item.peaks, 0, 1, w, h, '#4fc46f', monPos / item.frames);
        else drawSource(clipCtx, item, item.type === 'video' ? monEl : item.type === 'image' ? pool.image(item) : null, w, h);
      }
      const frames = item?.frames || 1;
      clipMon.querySelector('.kd-mon-head').style.left = (100 * monPos / frames) + '%';
      const zone = clipMon.querySelector('.kd-mon-zone');
      zone.hidden = !item || isStill(item);
      if (item) { zone.style.left = (100 * item.zoneIn / frames) + '%'; zone.style.width = (100 * (item.zoneOut - item.zoneIn) / frames) + '%'; }
      clipMon.querySelector('.kd-tc').textContent = tc(monPos);
      clipMon.querySelector('[data-kd=play] img').src = 'assets/kdenlive/media-playback-' + (monPlaying ? 'pause' : 'start') + '.svg';
    }
    function drawWave(ctx, peaks, from, to, w, h, color, head) {
      ctx.fillStyle = '#1b1e20'; ctx.fillRect(0, 0, w, h);
      if (peaks) {
        ctx.fillStyle = color; const n = peaks.length, a = Math.floor(from * n), b = Math.max(a + 1, Math.ceil(to * n));
        for (let x = 0; x < w; x++) { const v = peaks[Math.min(n - 1, a + Math.floor((x / w) * (b - a)))] || 0; const bh = Math.max(1, v * h * 0.9); ctx.fillRect(x, (h - bh) / 2, 1, bh); }
      }
      if (head != null) { ctx.fillStyle = '#fff'; ctx.fillRect(head * w, 0, 2, h); }
    }
    function seekMonitor(f) {
      const item = itemById(binSel); if (!item) return;
      monPos = Math.max(0, Math.min(item.frames - 1, Math.round(f)));
      if (monEl) monEl.currentTime = monPos / FPS;
      drawClipMonitor();
    }
    function playMonitor() {
      const item = itemById(binSel); if (!item) return;
      if (monPlaying) return stopMonitor();
      stop(); activeMon = 'clip'; monPlaying = true;
      const limit = isStill(item) ? item.frames : item.zoneOut;
      if (monPos >= limit - 1) monPos = isStill(item) ? 0 : item.zoneIn;
      const t0 = performance.now(), f0 = monPos;
      if (monEl) { monEl.currentTime = monPos / FPS; monEl.play().catch(() => {}); }
      const loop = (now) => {
        if (!monPlaying) return;
        monPos = monEl && !monEl.paused ? Math.round(monEl.currentTime * FPS) : f0 + ((now - t0) / 1000) * FPS;
        if (monPos >= limit - 1) { monPos = limit - 1; stopMonitor(); return; }
        drawClipMonitor(); monRaf = requestAnimationFrame(loop);
      };
      monRaf = requestAnimationFrame(loop); drawClipMonitor();
    }
    function stopMonitor() { monPlaying = false; cancelAnimationFrame(monRaf); monEl?.pause(); monPos = Math.round(monPos); drawClipMonitor(); }
    function setZone(which) {
      const item = itemById(binSel); if (!item || isStill(item)) return;
      if (which === 'in') { item.zoneIn = Math.min(monPos, item.zoneOut - 1); } else { item.zoneOut = Math.max(monPos + 1, item.zoneIn + 1); }
      commit(which === 'in' ? 'Set zone in' : 'Set zone out'); drawClipMonitor();
    }

    // ---------- project monitor + playback ----------
    const sourceFor = (clip, item) => item.type === 'image' ? pool.image(item) : item.type === 'video' ? pool.element(clip, item, 'picture') : null;
    function syncMedia(frame) {
      for (const c of p.clips) {
        const item = itemById(c.bin); if (!item || (item.type !== 'video' && item.type !== 'audio')) continue;
        const t = trackById(c.track), role = t.kind === 'video' ? 'picture' : 'sound';
        const el = pool.element(c, item, role);
        const active = frame >= c.start && frame < end(c) && !t.off;
        if (!active) { if (!el.paused) el.pause(); continue; }
        const want = (c.in + frame - c.start) / FPS;
        if (role === 'sound') pool.setGain(c.id, audioGain(c, frame));
        if (playing) {
          if (el.paused) { el.currentTime = want; el.play().catch(() => {}); }
          else if (Math.abs(el.currentTime - want) > 0.3) el.currentTime = want;
        } else {
          if (!el.paused) el.pause();
          if (Math.abs(el.currentTime - want) > 0.5 / FPS) el.currentTime = want;
        }
      }
    }
    function drawProject() {
      const f = Math.floor(pos);
      syncMedia(f);
      drawFrame(projCtx, p, f, sourceFor);
      const total = projectEnd(p);
      projMon.querySelector('.kd-mon-head').style.left = (total ? Math.min(100, 100 * f / total) : 0) + '%';
      projMon.querySelector('.kd-mon-zone').hidden = true;
      projMon.querySelector('.kd-tc').textContent = tc(f);
      $('.kd-tl-tc').textContent = tc(f) + ' / ' + tc(total);
      projMon.querySelector('[data-kd=play] img').src = 'assets/kdenlive/media-playback-' + (playing ? 'pause' : 'start') + '.svg';
      playhead.style.left = f * zoom + 'px';
    }
    function seek(f) { pos = Math.max(0, Math.round(f)); if (playing) { playF0 = pos; playT0 = performance.now(); } drawProject(); }
    function play() {
      if (playing) return stop();
      const total = projectEnd(p); if (!total) { status('The timeline is empty: drag a clip from the Project Bin onto a track'); return; }
      stopMonitor(); activeMon = 'project';
      pool.audio();
      if (pos >= total - 1) pos = 0;
      playing = true; playF0 = pos; playT0 = performance.now();
      raf = requestAnimationFrame(tick);
    }
    function tick(now) {
      if (!playing) return;
      const total = projectEnd(p);
      pos = playF0 + ((now - playT0) / 1000) * FPS;
      if (pos >= total) { pos = render ? total : total - 1; stop(); if (render) finishRender(); return; }
      drawProject(); followPlayhead();
      raf = requestAnimationFrame(tick);
    }
    function stop() { if (!playing) return; playing = false; cancelAnimationFrame(raf); pos = Math.floor(pos); pool.pauseAll(); drawProject(); }
    function followPlayhead() {
      const x = pos * zoom, w = scroller.clientWidth;
      if (x > scroller.scrollLeft + w - 30 || x < scroller.scrollLeft) scroller.scrollLeft = Math.max(0, x - 40);
    }

    // ---------- render (export) ----------
    function renderDialog() {
      if (!projectEnd(p)) { status('Nothing to render: the timeline is empty'); return; }
      stop();
      const presets = [['MP4 - the dominating format (H264/AAC)', 'video/mp4;codecs=avc1,mp4a.40.2', 'mp4'], ['WebM - the widespread free format (VP9/Opus)', 'video/webm;codecs=vp9,opus', 'webm'], ['WebM (VP8/Vorbis)', 'video/webm;codecs=vp8,opus', 'webm']].filter(([, m]) => window.MediaRecorder?.isTypeSupported?.(m));
      if (!presets.length) { showDialog('Render', '<p>This system has no video encoder available.</p>', null, null); return; }
      const form = showDialog('Rendering', '<label>Format<select name="preset">' + presets.map(([l, m, x], i) => '<option value="' + i + '">' + esc(l) + '</option>').join('') + '</select></label><label>Output file<input name="name" value="untitled.' + presets[0][2] + '" required></label><p class="kd-muted">Full project, ' + tc(projectEnd(p)) + ' at 1280×720, 25 fps. Rendering plays the project in real time.</p>', 'Render to File', (f) => {
        const [, mime, ext] = presets[+f.preset.value];
        const name = f.name.value.trim().replace(/\.[^.]*$/, '') + '.' + ext;
        startRender(mime, name); return false;
      });
      form.preset.addEventListener('change', () => { form.name.value = form.name.value.replace(/\.[^.]*$/, '') + '.' + presets[+form.preset.value][2]; });
    }
    function startRender(mime, name) {
      const { stream: audioStream } = pool.audio();
      const stream = new MediaStream([...projCanvas.captureStream(FPS).getVideoTracks(), ...audioStream.getAudioTracks()]);
      const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6e6 });
      render = { recorder, chunks: [], name, mime };
      recorder.ondataavailable = (e) => { if (e.data.size) render?.chunks.push(e.data); };
      showDialog('Rendering', '<p>Rendering <b>' + esc(name) + '</b>…</p><progress class="kd-render-progress" max="100" value="0"></progress><p class="kd-muted kd-render-tc"></p>', null, null, { cancel: false });
      dialog.querySelector('footer').innerHTML = '<button type="button" data-dlg="abort">Abort Job</button>';
      dialog.querySelector('[data-dlg=abort]').addEventListener('click', () => { const r = render; render = null; stop(); r.recorder.onstop = null; r.recorder.stop(); dialog.close(); status('Rendering aborted'); });
      pos = 0; recorder.start(250);
      playing = true; playF0 = 0; playT0 = performance.now(); raf = requestAnimationFrame(tick);
      const progress = () => { if (!render) return; const total = projectEnd(p); dialog.querySelector('.kd-render-progress').value = 100 * pos / total; dialog.querySelector('.kd-render-tc').textContent = tc(pos) + ' / ' + tc(total); requestAnimationFrame(progress); };
      progress();
    }
    function finishRender() {
      const r = render; if (!r) return;
      r.recorder.onstop = () => {
        render = null;
        const url = URL.createObjectURL(new Blob(r.chunks, { type: r.mime.split(';')[0] }));
        showDialog('Rendering', '<p>Rendering of <b>' + esc(r.name) + '</b> finished.</p><video class="kd-render-video" src="' + url + '" controls></video>', null, null);
        dialog.querySelector('footer').insertAdjacentHTML('afterbegin', '<a class="kd-button kd-primary" href="' + url + '" download="' + esc(r.name) + '">Save ' + esc(r.name) + '</a>');
        status('Rendering of ' + esc(r.name) + ' finished');
      };
      r.recorder.stop();
    }

    // ---------- timeline ----------
    function rulerStep() { const steps = [1, 5, 25, 50, 125, 250, 750, 1500, 3000, 7500, 15000, 45000]; return steps.find((s) => s * zoom >= 80) || 45000; }
    function renderTimeline() {
      const total = projectEnd(p), width = Math.max(scroller.clientWidth, (total + 60 * FPS) * zoom);
      inner.style.width = width + 'px';
      const step = rulerStep(), minor = step >= 25 ? step / 5 : step;
      let marks = '';
      for (let f = 0; f * zoom < width; f += step) marks += '<span style="left:' + f * zoom + 'px">' + tc(f) + '</span>';
      ruler.innerHTML = marks; ruler.style.setProperty('--minor', minor * zoom + 'px');
      heads.innerHTML = '<div class="kd-th-master">Master</div>' + p.tracks.map((t) => '<div class="kd-th" data-track="' + t.id + '" data-kind="' + t.kind + '" style="height:' + TRACK_H[t.kind] + 'px" ' + (t.id === activeTrack ? 'aria-current="true"' : '') + '><span class="kd-th-name">' + t.id + '</span>'
        + '<button type="button" data-kd="track-off" title="' + (t.kind === 'video' ? (t.off ? 'Show' : 'Hide') : (t.off ? 'Unmute' : 'Mute')) + '" aria-pressed="' + t.off + '">' + ic(t.kind === 'video' ? (t.off ? 'view-hidden' : 'view-visible') : (t.off ? 'audio-volume-muted' : 'audio-volume-high')) + '</button>'
        + '<button type="button" data-kd="track-lock" title="' + (t.locked ? 'Unlock track' : 'Lock track') + '" aria-pressed="' + t.locked + '">' + ic(t.locked ? 'object-locked' : 'object-unlocked') + '</button></div>').join('');
      tracksEl.innerHTML = p.tracks.map((t) => '<div class="kd-track" data-track="' + t.id + '" data-kind="' + t.kind + '" style="height:' + TRACK_H[t.kind] + 'px"' + (t.off ? ' data-off' : '') + (t.locked ? ' data-locked' : '') + '>'
        + p.clips.filter((c) => c.track === t.id).map((c) => clipMarkup(c, t)).join('') + '</div>').join('');
      tracksEl.querySelectorAll('canvas[data-wave]').forEach((cv) => {
        const c = clipById(+cv.dataset.wave), item = itemById(c?.bin); if (!item) return;
        cv.width = Math.min(4000, Math.max(1, Math.round(len(c) * zoom))); cv.height = 28;
        drawWave(cv.getContext('2d'), item.peaks, c.in / item.frames, c.out / item.frames, cv.width, cv.height, '#7fe3a0', null);
      });
      for (const b of root.querySelectorAll('[data-kd^=tool-]')) b.setAttribute('aria-pressed', String(b.dataset.kd === 'tool-' + tool));
      root.querySelector('.kd-tl-tools [data-kd=snap]').setAttribute('aria-pressed', String(snap));
      tracksEl.dataset.tool = tool;
      $('.kd-zoom').value = sliderFromZoom(zoom);
      playhead.style.left = Math.floor(pos) * zoom + 'px';
    }
    function clipMarkup(c, t) {
      const item = itemById(c.bin), w = len(c) * zoom;
      const bg = t.kind === 'video' && item.thumb ? ' --thumb:url(' + item.thumb + ');' : item.type === 'color' && t.kind === 'video' ? ' --swatch:' + item.color + ';' : '';
      return '<div class="kd-clip kd-clip-' + (t.kind === 'audio' ? 'audio' : item.type) + (sel.has(c.id) ? ' kd-sel' : '') + (c.group ? ' kd-grouped' : '') + '" data-clip="' + c.id + '" style="left:' + c.start * zoom + 'px;width:' + w + 'px;' + bg + '" title="' + esc(item.name) + ' (' + tc(len(c)) + ')">'
        + (t.kind === 'audio' ? '<canvas data-wave="' + c.id + '"></canvas>' : '')
        + '<span class="kd-clip-name">' + esc(item.name) + '</span>'
        + (c.fx.length ? '<span class="kd-clip-fx">' + esc(c.fx.map((e) => effectDef(e.id).name).join(' / ')) + '</span>' : '')
        + '</div>';
    }
    const frameAt = (clientX) => Math.max(0, Math.round((clientX - inner.getBoundingClientRect().left) / zoom));
    const trackAt = (clientY) => { for (const el of tracksEl.children) { const r = el.getBoundingClientRect(); if (clientY >= r.top && clientY < r.bottom) return trackById(el.dataset.track); } return null; };
    function snapDelta(frames, exclude) {
      if (!snap) return null;
      const pts = [Math.floor(pos), 0];
      for (const c of p.clips) if (!exclude.includes(c)) pts.push(c.start, end(c));
      let best = null; const tol = 8 / zoom;
      for (const f of frames) for (const pt of pts) { const d = pt - f; if (Math.abs(d) <= tol && (best === null || Math.abs(d) < Math.abs(best))) best = d; }
      return best;
    }
    function setZoom(z, anchorX) {
      const ax = anchorX ?? (Math.floor(pos) * zoom - scroller.scrollLeft), frameAtAnchor = (scroller.scrollLeft + ax) / zoom;
      zoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, z));
      renderTimeline(); scroller.scrollLeft = frameAtAnchor * zoom - ax;
    }

    function insertItem(item, track, frame) {
      if (!item || !track) return false;
      let t = track;
      if (item.type === 'audio' && t.kind === 'video') t = trackAtLane(p, 'audio', lane(p, t.id));
      if (isStill(item) && t.kind === 'audio') t = trackAtLane(p, 'video', lane(p, t.id));
      if (!t || t.locked) { status('Cannot insert clip: the track is locked'); return false; }
      const base = { bin: item.id, start: frame, in: isStill(item) ? 0 : item.zoneIn, out: isStill(item) ? item.frames : item.zoneOut, fx: [], group: null };
      const add = [{ ...base, id: p.nextId++, track: t.id }];
      if (t.kind === 'video' && item.type === 'video' && item.hasAudio) {
        const at = trackAtLane(p, 'audio', lane(p, t.id));
        if (at && !at.locked) { const g = p.nextId++; add[0].group = g; add.push({ ...base, fx: [], id: p.nextId++, track: at.id, group: g }); }
      }
      const pt = snapDelta([frame, frame + len(add[0])], []);
      if (pt !== null) for (const c of add) c.start += pt;
      if (overlaps(p, add)) { status('Not enough space on track <b>' + t.id + '</b> to insert the clip here'); return false; }
      p.clips.push(...add); sel = new Set(add.map((c) => c.id)); activeTrack = t.id;
      commit('Insert clip'); return true;
    }
    function deleteSelection() {
      const del = expanded(sel).filter((c) => !trackById(c.track).locked); if (!del.length) return;
      for (const c of del) pool.drop(c.id);
      p.clips = p.clips.filter((c) => !del.includes(c)); sel.clear();
      commit(del.length > 1 ? 'Delete ' + del.length + ' clips' : 'Delete clip');
    }
    function cutAt(clip, f) {
      let did = false; const regroup = new Map();
      for (const m of members(clip)) {
        if (f <= m.start || f >= end(m) || trackById(m.track).locked) continue;
        const cut = f - m.start;
        const right = { ...structuredClone(m), id: p.nextId++, start: f, in: m.in + cut };
        if (m.group) { if (!regroup.has(m.group)) regroup.set(m.group, p.nextId++); right.group = regroup.get(m.group); }
        m.out = m.in + cut; p.clips.push(right); did = true;
      }
      return did;
    }
    function cutAtPlayhead() {
      const f = Math.floor(pos);
      let targets = expanded(sel).filter((c) => f > c.start && f < end(c));
      if (!targets.length) targets = p.clips.filter((c) => c.track === activeTrack && f > c.start && f < end(c));
      const done = new Set(); let did = false;
      for (const c of targets) { if (done.has(c.group || c.id)) continue; done.add(c.group || c.id); did = cutAt(c, f) || did; }
      if (did) commit('Cut clip'); else status('No clip to cut at the playhead on track <b>' + activeTrack + '</b>');
    }
    function groupSelection(on) {
      const list = expanded(sel); if (on && list.length < 2) return;
      const g = on ? p.nextId++ : null; for (const c of list) c.group = g;
      commit(on ? 'Group clips' : 'Ungroup clips');
    }
    function addEffect(effId, clipIds) {
      const d = effectDef(effId); const targets = [...clipIds].map(clipById).filter((c) => c && trackById(c.track).kind === d.kind);
      if (!targets.length) { status('Select a ' + d.kind + ' clip in the timeline to add <b>' + esc(d.name) + '</b>'); return; }
      for (const c of targets) c.fx.push(newEffect(effId));
      sel = new Set(targets.map((c) => c.id)); commit('Add effect'); showTab('stack');
    }
    function insertZone() {
      const item = itemById(binSel); if (!item) { status('Select a clip in the Project Bin first'); return; }
      insertItem(item, trackById(activeTrack), Math.floor(pos));
    }

    // ---------- timeline pointer ----------
    let drag = null;
    tracksEl.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      root.focus({ preventScroll: true }); closeMenu(); activeMon = 'project';
      const clipEl = e.target.closest('.kd-clip'), clip = clipEl && clipById(+clipEl.dataset.clip);
      const track = trackAt(e.clientY), f = frameAt(e.clientX);
      if (track) activeTrack = track.id;
      if (tool === 'razor') { if (clip && !trackById(clip.track).locked && cutAt(clip, f)) commit('Cut clip'); else renderTimeline(); return; }
      if (tool === 'spacer') {
        const moving = p.clips.filter((c) => c.start >= f && !trackById(c.track).locked);
        if (!moving.length) return;
        let min = Infinity;
        for (const c of moving) { const before = p.clips.filter((b) => b.track === c.track && !moving.includes(b) && end(b) <= c.start); min = Math.min(min, c.start - Math.max(0, ...before.map(end))); }
        drag = { mode: 'spacer', x0: e.clientX, items: moving.map((c) => ({ c, start: c.start })), min, changed: false };
        tracksEl.setPointerCapture(e.pointerId); return;
      }
      if (!clip) { if (!e.shiftKey && !e.ctrlKey) sel.clear(); renderTimeline(); renderStack(); return; }
      if (e.shiftKey || e.ctrlKey || e.metaKey) { if (sel.has(clip.id)) sel.delete(clip.id); else sel.add(clip.id); }
      else if (!sel.has(clip.id)) sel = new Set([clip.id]);
      renderStack();
      if (trackById(clip.track).locked || !sel.has(clip.id)) { renderTimeline(); return; }
      const r = clipEl.getBoundingClientRect(), edge = Math.min(8, r.width / 4);
      const mode = e.clientX - r.left < edge ? 'trim-in' : r.right - e.clientX < edge ? 'trim-out' : 'move';
      const list = mode === 'move' ? expanded(sel).filter((c) => !trackById(c.track).locked) : members(clip);
      drag = { mode, x0: e.clientX, clip, items: list.map((c) => ({ c, start: c.start, in: c.in, out: c.out, track: c.track })), changed: false, laneDelta: 0 };
      tracksEl.setPointerCapture(e.pointerId);
      renderTimeline();
    });
    tracksEl.addEventListener('pointermove', (e) => {
      if (!drag) { const el = e.target.closest('.kd-clip'); if (tool === 'select' && el) { const r = el.getBoundingClientRect(), edge = Math.min(8, r.width / 4); tracksEl.style.cursor = e.clientX - r.left < edge || r.right - e.clientX < edge ? 'ew-resize' : ''; } else tracksEl.style.cursor = ''; return; }
      let d = Math.round((e.clientX - drag.x0) / zoom);
      const prev = drag.items.map(({ c }) => ({ c, start: c.start, in: c.in, out: c.out, track: c.track }));
      const revert = () => { for (const q of prev) Object.assign(q.c, { start: q.start, in: q.in, out: q.out, track: q.track }); };
      const apply = (d, laneDelta) => {
        for (const it of drag.items) {
          const c = it.c, item = itemById(c.bin);
          if (drag.mode === 'move' || drag.mode === 'spacer') {
            c.start = it.start + d;
            if (drag.mode === 'move' && laneDelta) { const t = trackById(it.track); c.track = trackAtLane(p, t.kind, lane(p, it.track) + laneDelta)?.id || it.track; } else if (drag.mode === 'move') c.track = it.track;
          } else if (drag.mode === 'trim-in') {
            let nd = Math.min(d, it.out - it.in - 1); if (!isStill(item)) nd = Math.max(nd, -it.in); nd = Math.max(nd, -it.start);
            c.in = it.in + nd; c.start = it.start + nd;
          } else {
            let nd = Math.max(d, -(it.out - it.in - 1)); if (!isStill(item)) nd = Math.min(nd, item.frames - it.out);
            c.out = it.out + nd;
          }
        }
      };
      if (drag.mode === 'spacer') { d = Math.max(d, -drag.min); apply(d); drag.changed = d !== 0; renderTimeline(); return; }
      const moved = drag.items.map((i) => i.c);
      if (drag.mode === 'move') {
        const s = drag.clip; const base = drag.items.find((i) => i.c === s);
        const sd = snapDelta([base.start + d, base.start + d + len(s)], moved); if (sd !== null) d += sd;
        d = Math.max(d, -Math.min(...drag.items.map((i) => i.start)));
        const over = trackAt(e.clientY), from = trackById(base.track);
        let laneDelta = over && over.kind === from.kind ? lane(p, over.id) - lane(p, base.track) : drag.laneDelta;
        if (drag.items.some((i) => { const t = trackById(i.track); return !trackAtLane(p, t.kind, lane(p, i.track) + laneDelta) || trackAtLane(p, t.kind, lane(p, i.track) + laneDelta).locked; })) laneDelta = drag.laneDelta;
        apply(d, laneDelta);
        if (overlaps(p, moved)) { apply(d, drag.laneDelta); if (overlaps(p, moved)) revert(); }
        else drag.laneDelta = laneDelta;
      } else {
        const it = drag.items.find((i) => i.c === drag.clip);
        const edgeF = drag.mode === 'trim-in' ? it.start + d : it.start + (it.out - it.in) + d;
        const sd = snapDelta([edgeF], moved); if (sd !== null) d += sd;
        apply(d);
        if (overlaps(p, moved)) revert();
      }
      drag.changed = drag.items.some((i) => i.c.start !== i.start || i.c.in !== i.in || i.c.out !== i.out || (i.track && i.c.track !== i.track));
      renderTimeline(); if (!playing) drawProject();
    });
    const endDrag = () => {
      if (!drag) return;
      const { mode, changed } = drag; drag = null;
      if (changed) commit(mode === 'move' ? 'Move clip' : mode === 'spacer' ? 'Move space' : 'Resize clip');
    };
    tracksEl.addEventListener('pointerup', endDrag); tracksEl.addEventListener('pointercancel', endDrag);
    tracksEl.addEventListener('dblclick', (e) => { const el = e.target.closest('.kd-clip'); if (!el || tool !== 'select') return; const c = clipById(+el.dataset.clip); binSel = c.bin; renderBin(); loadMonitorSource(); showTab('stack'); });

    // Ruler scrubbing (timeline and monitor rulers).
    function scrub(el, onFrame) {
      el.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return; root.focus({ preventScroll: true }); el.setPointerCapture(e.pointerId); onFrame(e);
        const move = (ev) => onFrame(ev); const up = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); };
        el.addEventListener('pointermove', move); el.addEventListener('pointerup', up);
      });
    }
    scrub(ruler, (e) => { activeMon = 'project'; seek(frameAt(e.clientX)); });
    scrub(projMon.querySelector('.kd-mon-ruler'), (e) => { activeMon = 'project'; const r = e.currentTarget?.getBoundingClientRect?.() || projMon.querySelector('.kd-mon-ruler').getBoundingClientRect(); seek(projectEnd(p) * Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))); });
    scrub(clipMon.querySelector('.kd-mon-ruler'), (e) => { activeMon = 'clip'; const r = clipMon.querySelector('.kd-mon-ruler').getBoundingClientRect(); const item = itemById(binSel); if (item) seekMonitor(item.frames * Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))); });
    projMon.addEventListener('pointerdown', () => { activeMon = 'project'; });
    clipMon.addEventListener('pointerdown', () => { activeMon = 'clip'; });
    projMon.querySelector('.kd-screen').addEventListener('click', () => play());
    clipMon.querySelector('.kd-screen').addEventListener('click', () => playMonitor());
    scroller.addEventListener('wheel', (e) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault(); setZoom(zoom * (e.deltaY < 0 ? 1.25 : 0.8), e.clientX - scroller.getBoundingClientRect().left);
    }, { passive: false });

    // ---------- drag from bin / effects onto the timeline ----------
    let carry = null;
    function startCarry(e, kind, id, label) {
      const x0 = e.clientX, y0 = e.clientY;
      const move = (ev) => {
        if (!carry) {
          if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
          carry = { kind, id, ghost: document.createElement('div') };
          carry.ghost.className = 'kd-ghost'; carry.ghost.textContent = label; root.append(carry.ghost);
        }
        const r = root.getBoundingClientRect();
        carry.ghost.style.left = ev.clientX - r.left + 12 + 'px'; carry.ghost.style.top = ev.clientY - r.top + 8 + 'px';
        const t = document.elementFromPoint(ev.clientX, ev.clientY);
        tracksEl.querySelectorAll('.kd-drop').forEach((n) => n.classList.remove('kd-drop'));
        (kind === 'bin' ? t?.closest('.kd-track') : t?.closest('.kd-clip'))?.classList.add('kd-drop');
      };
      const up = (ev) => {
        window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
        if (!carry) return;
        carry.ghost.remove(); tracksEl.querySelectorAll('.kd-drop').forEach((n) => n.classList.remove('kd-drop'));
        const t = ev.type === 'pointerup' ? document.elementFromPoint(ev.clientX, ev.clientY) : null;
        if (kind === 'bin' && t?.closest('.kd-track')) insertItem(itemById(id), trackById(t.closest('.kd-track').dataset.track), frameAt(ev.clientX));
        if (kind === 'fx' && t?.closest('.kd-clip')) addEffect(id, [+t.closest('.kd-clip').dataset.clip]);
        carry = null;
      };
      window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    }
    binEl.addEventListener('pointerdown', (e) => {
      const row = e.target.closest('[data-bin]'); if (!row || e.button !== 0) return;
      const id = +row.dataset.bin;
      if (binSel !== id) { binSel = id; renderBin(); loadMonitorSource(); }
      activeMon = 'clip'; e.preventDefault(); root.focus({ preventScroll: true });
      startCarry(e, 'bin', id, itemById(id).name);
    });
    binEl.addEventListener('dblclick', (e) => {
      const row = e.target.closest('[data-bin]'); if (!row) { fileInput.click(); return; }
      const item = itemById(+row.dataset.bin);
      if (item.type === 'title') titleDialog(item); else if (item.type === 'color') colorDialog(item);
    });
    effectsEl.addEventListener('pointerdown', (e) => { const row = e.target.closest('[data-fx]'); if (row && e.button === 0) { e.preventDefault(); startCarry(e, 'fx', row.dataset.fx, effectDef(row.dataset.fx).name); } });
    effectsEl.addEventListener('dblclick', (e) => { const row = e.target.closest('[data-fx]'); if (row) addEffect(row.dataset.fx, sel); });
    root.addEventListener('dragover', (e) => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); root.classList.add('kd-filedrop'); } });
    root.addEventListener('dragleave', (e) => { if (!root.contains(e.relatedTarget)) root.classList.remove('kd-filedrop'); });
    root.addEventListener('drop', (e) => { if (!e.dataTransfer.files.length) return; e.preventDefault(); root.classList.remove('kd-filedrop'); showTab('bin'); addFiles([...e.dataTransfer.files]); });
    fileInput.addEventListener('change', () => { const files = [...fileInput.files]; fileInput.value = ''; if (files.length) addFiles(files); });

    // ---------- effects + stack + history panels ----------
    function renderEffects() {
      const q = fxQuery.toLowerCase(), cats = [...new Set(EFFECTS.map((e) => e.cat))].sort();
      effectsEl.innerHTML = cats.map((cat) => { const list = EFFECTS.filter((e) => e.cat === cat && (!q || e.name.toLowerCase().includes(q))); return list.length ? '<details open><summary>' + esc(cat) + '</summary>' + list.map((e) => '<div class="kd-fx-item" data-fx="' + e.id + '" title="Drag onto a clip, or double-click to add it to the selected clips">' + ic(e.kind === 'audio' ? 'audio-volume-high' : 'view-visible') + esc(e.name) + '</div>').join('') + '</details>' : ''; }).join('') || '<p class="kd-empty">No effect matches.</p>';
    }
    function renderStack() {
      const c = clipById([...sel][0]);
      if (!c) { stackEl.innerHTML = '<p class="kd-empty">Select a clip in the timeline to see its effects.</p>'; return; }
      const item = itemById(c.bin);
      stackEl.innerHTML = '<div class="kd-stack-head">' + esc(item.name) + ' effects</div>' + (c.fx.length ? c.fx.map((e, i) => { const d = effectDef(e.id); return '<div class="kd-fx" data-i="' + i + '"><div class="kd-fx-title"><input type="checkbox" data-fx-on ' + (e.on ? 'checked' : '') + ' aria-label="Enable ' + esc(d.name) + '"><b>' + esc(d.name) + '</b><button type="button" data-kd="fx-up" title="Move effect up" ' + (i ? '' : 'disabled') + '>▲</button><button type="button" data-kd="fx-del" title="Delete effect">' + ic('edit-delete') + '</button></div>' + d.params.map((pr) => '<label class="kd-param"><span>' + esc(pr.label) + '</span><input type="range" min="' + pr.min + '" max="' + pr.max + '" value="' + e.p[pr.key] + '" data-param="' + pr.key + '"><output>' + e.p[pr.key] + ' ' + pr.unit + '</output></label>').join('') + '</div>'; }).join('') : '<p class="kd-empty">No effects. Drag one from the Effects tab onto the clip.</p>');
    }
    stackEl.addEventListener('input', (e) => {
      const box = e.target.closest('.kd-fx'), c = clipById([...sel][0]); if (!box || !c) return;
      const fx = c.fx[+box.dataset.i];
      if (e.target.dataset.param) { fx.p[e.target.dataset.param] = +e.target.value; const pr = effectDef(fx.id).params.find((x) => x.key === e.target.dataset.param); e.target.nextElementSibling.textContent = e.target.value + ' ' + pr.unit; }
      if (e.target.hasAttribute('data-fx-on')) fx.on = e.target.checked;
      if (!playing) drawProject();
    });
    stackEl.addEventListener('change', (e) => { if (e.target.closest('.kd-fx')) { commit('Change effect'); } });
    function renderHistory() {
      historyEl.innerHTML = history.map((h, i) => '<button type="button" data-h="' + i + '" class="' + (i === hIndex ? 'kd-h-current' : i > hIndex ? 'kd-h-redo' : '') + '">' + esc(h.label) + '</button>').join('');
      historyEl.querySelector('.kd-h-current')?.scrollIntoView({ block: 'nearest' });
    }
    historyEl.addEventListener('click', (e) => { const b = e.target.closest('[data-h]'); if (b) restore(+b.dataset.h); });
    function showTab(id) {
      root.querySelectorAll('[data-kd-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.kdTab === id)));
      root.querySelectorAll('.kd-panel').forEach((pnl) => { pnl.hidden = pnl.dataset.panel !== id; });
    }

    // ---------- menus ----------
    function openMenu(name, anchor) {
      if (!menuPop.hidden && menuPop.dataset.menu === name) return closeMenu();
      menuPop.dataset.menu = name;
      menuPop.innerHTML = MENUS[name].map((m) => m === '-' ? '<hr>' : '<button type="button" role="menuitem" data-kd="' + m[2] + '"' + (disabledAction(m[2]) ? ' disabled' : '') + '><span>' + (m[2] === 'snap' ? (snap ? '✓ ' : '') : '') + m[0] + '</span><kbd>' + m[1] + '</kbd></button>').join('');
      const r = anchor.getBoundingClientRect(), rr = root.getBoundingClientRect();
      menuPop.style.left = r.left - rr.left + 'px'; menuPop.style.top = r.bottom - rr.top + 'px'; menuPop.hidden = false;
      root.querySelectorAll('[data-kd-menu]').forEach((b) => b.setAttribute('aria-expanded', String(b === anchor)));
    }
    function closeMenu() { menuPop.hidden = true; root.querySelectorAll('[data-kd-menu]').forEach((b) => b.setAttribute('aria-expanded', 'false')); }
    const disabledAction = (a) => (a === 'undo' && hIndex <= 0) || (a === 'redo' && hIndex >= history.length - 1) || (['delete', 'group', 'ungroup'].includes(a) && !sel.size) || (a === 'bin-delete' && !binSel) || (['zone-in', 'zone-out', 'insert'].includes(a) && !binSel) || (a === 'render' && !projectEnd(p));
    root.addEventListener('pointerover', (e) => { const b = e.target.closest('[data-kd-menu]'); if (b && !menuPop.hidden && menuPop.dataset.menu !== b.dataset.kdMenu) openMenu(b.dataset.kdMenu, b); });

    function newDocument() {
      stop(); stopMonitor(); for (const id of [...pool.all().keys()]) pool.drop(id);
      p = newProject(); sel.clear(); binSel = null; pos = 0; history = []; hIndex = -1; commit('New Project'); loadMonitorSource();
    }
    function act(a) {
      switch (a) {
        case 'new': if (!modified) return newDocument(); showDialog('New Project', '<p>The project <b>Untitled</b> has been changed. Discard the changes and start a new project?</p>', 'Discard', () => newDocument()); break;
        case 'render': renderDialog(); break;
        case 'quit': shell.close?.(); break;
        case 'undo': restore(hIndex - 1); break;
        case 'redo': restore(hIndex + 1); break;
        case 'select-all': sel = new Set(p.clips.map((c) => c.id)); renderTimeline(); renderStack(); break;
        case 'delete': deleteSelection(); break;
        case 'add-clip': fileInput.click(); break;
        case 'add-color': colorDialog(); break;
        case 'add-title': titleDialog(); break;
        case 'bin-delete': deleteBinClip(); break;
        case 'tool-select': case 'tool-razor': case 'tool-spacer': tool = a.slice(5); status(HINTS[tool]); renderTimeline(); break;
        case 'cut': cutAtPlayhead(); break;
        case 'insert': insertZone(); break;
        case 'group': groupSelection(true); break;
        case 'ungroup': groupSelection(false); break;
        case 'snap': snap = !snap; renderTimeline(); break;
        case 'zoom-in': setZoom(zoom * 1.5); break;
        case 'zoom-out': setZoom(zoom / 1.5); break;
        case 'play': activeMon === 'clip' ? playMonitor() : play(); break;
        case 'start': activeMon === 'clip' ? seekMonitor(0) : seek(0); break;
        case 'end': activeMon === 'clip' ? seekMonitor(Infinity) : seek(Math.max(0, projectEnd(p) - 1)); break;
        case 'prev': case 'next': { const d = a === 'next' ? 1 : -1; if (activeMon === 'clip') { stopMonitor(); seekMonitor(monPos + d); } else { stop(); seek(Math.floor(pos) + d); } break; }
        case 'zone-in': setZone('in'); break;
        case 'zone-out': setZone('out'); break;
        case 'about': about(); break;
      }
    }
    root.addEventListener('click', (e) => {
      const menuBtn = e.target.closest('[data-kd-menu]');
      if (menuBtn) { openMenu(menuBtn.dataset.kdMenu, menuBtn); return; }
      if (!menuPop.contains(e.target)) closeMenu();
      const b = e.target.closest('[data-kd]'); if (!b || b.disabled) return;
      if (menuPop.contains(b)) closeMenu();
      const a = b.dataset.kd;
      if (b.closest('.kd-monitor')) activeMon = b.closest('.kd-monitor').dataset.mon;
      if (a === 'track-off' || a === 'track-lock') {
        const t = trackById(b.closest('[data-track]').dataset.track);
        if (a === 'track-off') { t.off = !t.off; commit(t.kind === 'video' ? (t.off ? 'Hide track' : 'Show track') : (t.off ? 'Mute track' : 'Unmute track')); }
        else { t.locked = !t.locked; commit(t.locked ? 'Lock track' : 'Unlock track'); }
        return;
      }
      if (a === 'fx-del' || a === 'fx-up') {
        const c = clipById([...sel][0]), i = +b.closest('.kd-fx').dataset.i; if (!c) return;
        if (a === 'fx-del') c.fx.splice(i, 1); else [c.fx[i - 1], c.fx[i]] = [c.fx[i], c.fx[i - 1]];
        commit(a === 'fx-del' ? 'Delete effect' : 'Move effect'); return;
      }
      act(a);
    });
    heads.addEventListener('pointerdown', (e) => { const h = e.target.closest('[data-track]'); if (h && !e.target.closest('button')) { activeTrack = h.dataset.track; renderTimeline(); } });
    root.querySelectorAll('[data-kd-tab]').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.kdTab)));
    root.addEventListener('input', (e) => {
      if (e.target.dataset.kdSearch === 'bin') { binQuery = e.target.value; renderBin(); }
      if (e.target.dataset.kdSearch === 'effects') { fxQuery = e.target.value; renderEffects(); }
      if (e.target.classList.contains('kd-zoom')) setZoom(zoomFromSlider(+e.target.value));
    });

    root.addEventListener('keydown', (e) => {
      if (dialog.open || e.target.matches('input:not([type=range]):not([type=checkbox]),textarea,select')) return;
      const k = e.key, mod = e.ctrlKey || e.metaKey, lower = k.toLowerCase();
      const map = mod ? { z: e.shiftKey ? 'redo' : 'undo', y: 'redo', n: 'new', a: 'select-all', g: e.shiftKey ? 'ungroup' : 'group', i: 'add-clip', q: 'quit', enter: 'render', '+': 'zoom-in', '=': 'zoom-in', '-': 'zoom-out' }
        : { ' ': 'play', delete: 'delete', backspace: 'delete', home: 'start', end: 'end', arrowleft: 'prev', arrowright: 'next', s: 'tool-select', x: 'tool-razor', m: 'tool-spacer', i: 'zone-in', o: 'zone-out', v: 'insert', r: e.shiftKey ? 'cut' : null, escape: null };
      if (lower === 'escape') { if (!menuPop.hidden) { e.preventDefault(); e.stopPropagation(); closeMenu(); } return; }
      const a = map[lower]; if (!a || e.altKey) return;
      if ((k === 'r' || k === 'R') && !e.shiftKey) return;
      e.preventDefault(); e.stopPropagation(); act(a);
    });
    root.addEventListener('pointerdown', (e) => { if (!e.target.closest('input,textarea,select,dialog')) root.focus({ preventScroll: true }); if (!menuPop.contains(e.target) && !e.target.closest('[data-kd-menu]')) closeMenu(); });
    dialog.addEventListener('cancel', (e) => { if (render) e.preventDefault(); });

    const resize = new ResizeObserver(() => renderTimeline());
    resize.observe(scroller);

    // Start like a fresh Kdenlive session; the bin offers a few KDE wallpapers to edit with.
    renderEffects(); commit('New Project'); status(HINTS.select); setTitle(); loadMonitorSource();
    Promise.all(KDE_WALLPAPERS.slice(0, 4).map((w) => stillItem(w.image, w.id + '.webp').catch(() => null))).then((items) => {
      if (disposed || p.bin.length) return;
      for (const it of items) if (it) { it.id = p.nextId++; p.bin.push(it); }
      history[0].snap = structuredClone(p); renderBin();
    });
    requestAnimationFrame(() => { if (!disposed) renderTimeline(); });

    return () => {
      disposed = true; playing = false; monPlaying = false; cancelAnimationFrame(raf); cancelAnimationFrame(monRaf);
      if (render) { render.recorder.onstop = null; try { render.recorder.stop(); } catch {} render = null; }
      resize.disconnect(); monEl?.pause(); pool.dispose(); if (dialog.open) dialog.close();
    };
  }
};
