export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/api/krita-news') return kritaNews();
    return new Response('Not found', { status: 404 });
  }
};

// Krita's Welcome page news feed (KisNewsWidget reads krita.org's RSS).
let kritaNewsCache = null;
function decodeXmlText(value) {
  return value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
}
function plainText(html) {
  return decodeXmlText(html.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}
async function kritaNews() {
  if (kritaNewsCache && Date.now() - kritaNewsCache.at < 30 * 60 * 1000) return Response.json(kritaNewsCache.data);
  try {
    const response = await fetch('https://krita.org/en/index.xml', { headers: { 'User-Agent': 'Krita News Widget' } });
    if (!response.ok) throw new Error('feed ' + response.status);
    const xml = await response.text();
    const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 12).map(([, item]) => {
      const tag = name => (item.match(new RegExp('<' + name + '>([\\s\\S]*?)</' + name + '>')) || [, ''])[1];
      const description = decodeXmlText(tag('description'));
      const firstParagraph = (description.match(/<p>([\s\S]*?)<\/p>/) || [, description])[1];
      const link = decodeXmlText(tag('link')).trim();
      return {
        title: plainText(tag('title')),
        link: /^https:\/\/krita\.org\//.test(link) ? link : 'https://krita.org/en/',
        date: tag('pubDate').trim(),
        summary: (text => text.length > 300 ? text.slice(0, 300).replace(/\s+\S*$/, '') + '…' : text)(plainText(firstParagraph))
      };
    });
    const data = { items };
    kritaNewsCache = { at: Date.now(), data };
    return Response.json(data);
  } catch (error) {
    return Response.json({ items: [], error: 'Could not retrieve news from krita.org' }, { status: 502 });
  }
}

const members = new Map();
const connections = new Map();
const pcMembers = new Map();
const pcWindows = new Map();
const lastChatAt = new Map();
const sharedApps = new Set(['dolphin', 'settings', 'browser', 'messenger']);
const wallpapers = new Set(['hanabi', 'altai', 'nexus', 'flow', 'scarlet', 'next']);
let pcSettings = null;

function cleanDesktopSettings(value) {
  if (!value || typeof value !== 'object') return null;
  return {
    layout: value.layout === 'desktop' ? 'desktop' : 'folder',
    wallpaper: wallpapers.has(value.wallpaper) ? value.wallpaper : 'hanabi',
    wallpaperType: value.wallpaperType === 'color' ? 'color' : 'image',
    wallpaperFit: ['cover', 'scaled', 'keep', 'centered', 'tiled'].includes(value.wallpaperFit) ? value.wallpaperFit : 'cover',
    solidColor: /^#[0-9a-f]{6}$/i.test(value.solidColor || '') ? value.solidColor : '#1d99f3',
    iconSize: Math.max(36, Math.min(88, Number(value.iconSize) || 48)),
    labelWidth: ['narrow', 'medium', 'wide'].includes(value.labelWidth) ? value.labelWidth : 'medium',
    textLines: Math.max(1, Math.min(4, Number(value.textLines) || 2)),
    sort: ['manual', 'name', 'date', 'size'].includes(value.sort) ? value.sort : 'manual',
    cursorTheme: ['oxygen-zion', 'breeze'].includes(value.cursorTheme) ? value.cursorTheme : 'oxygen-zion'
  };
}

function cleanBrowserUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) return '';
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return '';
    return url.href;
  } catch { return ''; }
}
function cleanWindow(value) {
  if (!value || typeof value.sharedId !== 'string' || typeof value.appName !== 'string' || !sharedApps.has(value.appName)) return null;
  return {
    sharedId: value.sharedId.slice(0, 80),
    appName: value.appName,
    location: typeof value.location === 'string' ? value.location.slice(0, 160) : '',
    minimized: !!value.minimized,
    maximized: !!value.maximized,
    focused: !!value.focused,
    url: value.appName === 'browser' ? cleanBrowserUrl(value.url) : '',
    geometry: value.geometry && ['left', 'top', 'width', 'height'].every(key => Number.isFinite(Number(value.geometry[key]))) ? Object.fromEntries(['left', 'top', 'width', 'height'].map(key => [key, Math.max(0, Math.min(1, Number(value.geometry[key])))])) : null
  };
}
function sendToPc(message, exceptId = null) {
  for (const id of pcMembers.keys()) {
    if (id !== exceptId) connections.get(id)?.send(message);
  }
}
function pcPresence() {
  return [...pcMembers.values()];
}

export const room = {
  async onConnect(conn, room) {
    const user = { id: conn.id, username: conn.username || null };
    members.set(conn.id, user);
    connections.set(conn.id, conn);
    lastChatAt.delete(conn.id);
    conn.send({ type: 'welcome', id: conn.id, users: [...members.values()] });
    room.broadcast({ type: 'join', user }, { except: [conn.id] });
  },
  async onMessage(conn, raw, room) {
    if (!members.has(conn.id)) return;
    let input;
    try { input = JSON.parse(raw); } catch { return; }
    if (input.type === 'chat') {
      const now = Date.now();
      if (now - (lastChatAt.get(conn.id) || 0) < 650) return;
      const text = room.censor(String(input.text ?? '')).trim().slice(0, 500);
      if (!text) return;
      lastChatAt.set(conn.id, now);
      room.broadcast({ type: 'chat', id: conn.id, username: conn.username || null, text, time: now });
      return;
    }
    if (input.type === 'pc-join') {
      if (pcSettings === null) pcSettings = cleanDesktopSettings(input.settings);
      if (!pcMembers.has(conn.id) && pcWindows.size === 0 && Array.isArray(input.windows)) {
        for (const candidate of input.windows.slice(0, 32)) {
          const record = cleanWindow(candidate);
          if (record) pcWindows.set(record.sharedId, record);
        }
      }
      pcMembers.set(conn.id, userFor(conn));
      conn.send({ type: 'pc-state', windows: [...pcWindows.values()], settings: pcSettings, users: pcPresence() });
      sendToPc({ type: 'pc-presence', users: pcPresence() }, conn.id);
      return;
    }
    if (input.type === 'pc-leave') {
      if (pcMembers.delete(conn.id)) sendToPc({ type: 'pc-presence', users: pcPresence() });
      return;
    }
    if (input.type !== 'pc-action' || !pcMembers.has(conn.id)) return;
    const action = input.action;
    if (!action || typeof action.type !== 'string') return;
    if (action.type === 'desktop-settings') {
      const settings = cleanDesktopSettings(action.settings);
      if (!settings) return;
      pcSettings = settings;
      sendToPc({ type: 'pc-action', action: { type: 'desktop-settings', settings } }, conn.id);
      return;
    }
    if (action.type === 'window-open') {
      const record = cleanWindow(action);
      if (!record || (pcWindows.size >= 32 && !pcWindows.has(record.sharedId))) return;
      pcWindows.set(record.sharedId, record);
      sendToPc({ type: 'pc-action', action: { ...record, type: 'window-open' } }, conn.id);
      return;
    }
    if (typeof action.sharedId !== 'string' || action.sharedId.length > 80) return;
    if (action.type === 'window-close') {
      pcWindows.delete(action.sharedId);
      sendToPc({ type: 'pc-action', action: { type: 'window-close', sharedId: action.sharedId } }, conn.id);
      return;
    }
    const record = pcWindows.get(action.sharedId);
    if (!record) return;
    if (action.type === 'browser-navigate') {
      if (record.appName !== 'browser') return;
      const url = cleanBrowserUrl(action.url);
      if (!url) return;
      record.url = url;
      sendToPc({ type: 'pc-action', action: { type: 'browser-navigate', sharedId: record.sharedId, url } }, conn.id);
      return;
    }
    if (action.type === 'window-minimize') record.minimized = true;
    else if (action.type === 'window-restore') record.minimized = false;
    else if (action.type === 'window-maximize') record.maximized = !!action.maximized;
    else if (action.type === 'window-focus') {
      for (const window of pcWindows.values()) window.focused = window.sharedId === record.sharedId;
    } else if (action.type === 'window-geometry') {
      const geometry = action.geometry;
      if (!geometry || !['left', 'top', 'width', 'height'].every(key => Number.isFinite(Number(geometry[key])))) return;
      record.geometry = Object.fromEntries(['left', 'top', 'width', 'height'].map(key => [key, Math.max(0, Math.min(1, Number(geometry[key])))]));
    } else return;
    sendToPc({ type: 'pc-action', action: {
      type: action.type, sharedId: record.sharedId,
      ...(action.type === 'window-maximize' ? { maximized: record.maximized } : {}),
      ...(action.type === 'window-geometry' ? { geometry: record.geometry } : {})
    } }, conn.id);
  },
  async onClose(conn, room) {
    members.delete(conn.id);
    connections.delete(conn.id);
    lastChatAt.delete(conn.id);
    if (pcMembers.delete(conn.id)) sendToPc({ type: 'pc-presence', users: pcPresence() });
    room.broadcast({ type: 'leave', id: conn.id });
  }
};

function userFor(conn) {
  return { id: conn.id, username: conn.username || null };
}
