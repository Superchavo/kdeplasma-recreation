import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createHash, randomBytes, randomUUID, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { MongoClient } from 'mongodb';
import { WebSocketServer, WebSocket } from 'ws';

const scrypt = promisify(scryptCallback);
const SESSION_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_BODY_BYTES = 16 * 1024;
const MAX_CHAT_HISTORY = 100;
const sharedApps = new Set(['dolphin', 'settings', 'browser', 'messenger']);
const wallpapers = new Set(['hanabi', 'altai', 'nexus', 'flow', 'scarlet', 'next']);
const mimeTypes = new Map([
  ['.avif', 'image/avif'], ['.mp3', 'audio/mpeg'], ['.mp4', 'video/mp4'],
  ['.ogg', 'audio/ogg'], ['.pdf', 'application/pdf'], ['.ttf', 'font/ttf'],
  ['.wasm', 'application/wasm'], ['.wav', 'audio/wav'], ['.webm', 'video/webm'],
  ['.css', 'text/css; charset=utf-8'], ['.html', 'text/html; charset=utf-8'],
  ['.ico', 'image/x-icon'], ['.jpeg', 'image/jpeg'], ['.jpg', 'image/jpeg'],
  ['.js', 'text/javascript; charset=utf-8'], ['.json', 'application/json; charset=utf-8'],
  ['.png', 'image/png'], ['.svg', 'image/svg+xml'], ['.webp', 'image/webp'],
  ['.woff', 'font/woff'], ['.woff2', 'font/woff2']
]);

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function validateUsername(value) {
  if (typeof value !== 'string' || !/^[a-zA-Z0-9_-]{3,32}$/.test(value)) {
    throw new HttpError(400, 'Username must be 3–32 letters, numbers, underscores, or hyphens.');
  }
  return value;
}

export function validatePassword(value, registering = false) {
  if (typeof value !== 'string' || value.length < 1 || value.length > 128 || (registering && value.length < 12)) {
    throw new HttpError(400, registering
      ? 'Password must be between 12 and 128 characters.'
      : 'Enter a valid password.');
  }
  return value;
}

export function cleanDesktopSettings(value) {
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
  } catch {
    return '';
  }
}

export function cleanWindow(value) {
  if (!value || typeof value.sharedId !== 'string' || typeof value.appName !== 'string' || !sharedApps.has(value.appName)) return null;
  return {
    sharedId: value.sharedId.slice(0, 80),
    appName: value.appName,
    location: typeof value.location === 'string' ? value.location.slice(0, 160) : '',
    minimized: !!value.minimized,
    maximized: !!value.maximized,
    focused: !!value.focused,
    url: value.appName === 'browser' ? cleanBrowserUrl(value.url) : '',
    geometry: value.geometry && ['left', 'top', 'width', 'height'].every(key => Number.isFinite(Number(value.geometry[key])))
      ? Object.fromEntries(['left', 'top', 'width', 'height'].map(key => [key, Math.max(0, Math.min(1, Number(value.geometry[key])))]))
      : null
  };
}

function safeUser(user) {
  return { id: user._id.toString(), username: user.username, isAdmin: user.role === 'admin' };
}

function tokenHash(token) {
  return createHash('sha256').update(token).digest('hex');
}

function cookies(request) {
  return Object.fromEntries((request.headers.cookie || '').split(';').map(part => {
    const separator = part.indexOf('=');
    return separator < 0 ? ['', ''] : [part.slice(0, separator).trim(), part.slice(separator + 1).trim()];
  }).filter(([name]) => name));
}

async function readSession(request, collections) {
  const token = cookies(request).plasma_session;
  if (!token || token.length > 128) return null;
  const session = await collections.sessions.findOne({ _id: tokenHash(token), expiresAt: { $gt: new Date() } });
  if (!session) return null;
  const user = await collections.users.findOne({ _id: session.userId });
  return user ? { session, user } : null;
}

function sessionCookie(token, secure) {
  return `plasma_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_MS / 1000}${secure ? '; Secure' : ''}`;
}

async function readJson(request) {
  const chunks = [];
  let length = 0;
  for await (const chunk of request) {
    length += chunk.length;
    if (length > MAX_BODY_BYTES) throw new HttpError(413, 'Request body is too large.');
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new HttpError(400, 'Request body must be valid JSON.');
  }
}

function json(response, status, value, headers = {}) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  response.end(JSON.stringify(value));
}

function verifyOrigin(request) {
  const origin = request.headers.origin;
  if (!origin) return;
  let originUrl;
  try {
    originUrl = new URL(origin);
  } catch {
    throw new HttpError(403, 'Cross-origin requests are not allowed.');
  }
  if (!['http:', 'https:'].includes(originUrl.protocol) || originUrl.host !== request.headers.host) {
    throw new HttpError(403, 'Cross-origin requests are not allowed.');
  }
}

async function createSession(user, collections, response, secure) {
  const token = randomBytes(32).toString('base64url');
  const createdAt = new Date();
  await collections.sessions.insertOne({
    _id: tokenHash(token),
    userId: user._id,
    createdAt,
    expiresAt: new Date(createdAt.getTime() + SESSION_MS)
  });
  response.setHeader('Set-Cookie', sessionCookie(token, secure));
}

let kritaNewsCache = null;
function decodeXmlText(value) {
  return value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
}
function plainText(html) {
  return decodeXmlText(html.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}
async function kritaNews() {
  if (kritaNewsCache && Date.now() - kritaNewsCache.at < 30 * 60 * 1000) return { items: kritaNewsCache.data };
  const response = await fetch('https://krita.org/en/index.xml', { headers: { 'User-Agent': 'Krita News Widget' } });
  if (!response.ok) throw new Error('Krita news feed returned HTTP ' + response.status);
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
  kritaNewsCache = { at: Date.now(), data: items };
  return { items };
}

export function createHttpHandler(db, { publicDir = path.dirname(fileURLToPath(import.meta.url)), secureCookies = process.env.NODE_ENV === 'production' } = {}) {
  const collections = {
    users: db.collection('users'),
    sessions: db.collection('sessions'),
    messages: db.collection('messages')
  };
  const authAttempts = new Map();

  return async (request, response) => {
    try {
      const url = new URL(request.url, `http://${request.headers.host || 'localhost'}`);
      if (url.pathname.startsWith('/api/')) {
        if (request.method === 'GET' && url.pathname === '/api/health') {
          await db.command({ ping: 1 });
          return json(response, 200, { status: 'ok' });
        }
        if (request.method === 'GET' && url.pathname === '/api/me') {
          const current = await readSession(request, collections);
          return json(response, 200, { user: current ? safeUser(current.user) : null });
        }
        if (request.method === 'POST' && ['/api/register', '/api/login', '/api/logout'].includes(url.pathname)) {
          verifyOrigin(request);
          if (url.pathname !== '/api/logout') {
            const address = request.socket.remoteAddress || 'unknown';
            const now = Date.now();
            if (authAttempts.size > 2000) {
              for (const [key, value] of authAttempts) if (now - value.startedAt >= 15 * 60 * 1000) authAttempts.delete(key);
            }
            const attempt = authAttempts.get(address);
            if (attempt && now - attempt.startedAt < 15 * 60 * 1000 && attempt.count >= 10) {
              throw new HttpError(429, 'Too many authentication attempts. Try again later.');
            }
            if (!attempt || now - attempt.startedAt >= 15 * 60 * 1000) authAttempts.set(address, { startedAt: now, count: 1 });
            else attempt.count++;
          }
          if (url.pathname === '/api/logout') {
            const token = cookies(request).plasma_session;
            if (token) await collections.sessions.deleteOne({ _id: tokenHash(token) });
            response.setHeader('Set-Cookie', `plasma_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secureCookies ? '; Secure' : ''}`);
            return json(response, 200, { ok: true });
          }

          const input = await readJson(request);
          const username = validateUsername(input?.username);
          const password = validatePassword(input?.password, url.pathname === '/api/register');
          const usernameKey = username.toLowerCase();
          let user;

          if (url.pathname === '/api/register') {
            const salt = randomBytes(16);
            const passwordHash = await scrypt(password, salt, 64);
            try {
              const result = await collections.users.insertOne({
                username,
                usernameKey,
                passwordSalt: salt.toString('hex'),
                passwordHash: passwordHash.toString('hex'),
                role: 'user',
                createdAt: new Date()
              });
              user = { _id: result.insertedId, username, role: 'user' };
            } catch (error) {
              if (error?.code === 11000) throw new HttpError(409, 'That username is already taken.');
              throw error;
            }
          } else {
            user = await collections.users.findOne({ usernameKey });
            const salt = user ? Buffer.from(user.passwordSalt, 'hex') : Buffer.alloc(16);
            const expected = user ? Buffer.from(user.passwordHash, 'hex') : Buffer.alloc(64);
            const supplied = await scrypt(password, salt, 64);
            if (!user || expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) {
              throw new HttpError(401, 'Username or password is incorrect.');
            }
          }

          await createSession(user, collections, response, secureCookies);
          authAttempts.delete(request.socket.remoteAddress || 'unknown');
          return json(response, 200, { user: safeUser(user) });
        }
        if (request.method === 'GET' && url.pathname === '/api/krita-news') {
          try {
            return json(response, 200, await kritaNews());
          } catch {
            return json(response, 502, { items: [], error: 'Could not retrieve news from krita.org' });
          }
        }
        return json(response, 404, { error: 'Not found' });
      }

      if (request.method !== 'GET' && request.method !== 'HEAD') {
        response.writeHead(405, { Allow: 'GET, HEAD' });
        return response.end('Method not allowed');
      }

      let pathname;
      try {
        pathname = decodeURIComponent(url.pathname);
      } catch {
        response.writeHead(400);
        return response.end('Bad request');
      }
      const requestedPath = pathname === '/' ? '/index.html' : pathname;
      const filename = path.resolve(publicDir, '.' + requestedPath);
      if (filename !== publicDir && !filename.startsWith(publicDir + path.sep)) {
        response.writeHead(403);
        return response.end('Forbidden');
      }
      const relativePath = path.relative(publicDir, filename);
      const pathParts = relativePath.split(path.sep);
      if (pathParts.some(part => part.startsWith('.')) || ['node_modules', 'test', 'docs'].includes(pathParts[0])
        || ['server.js', 'package.json', 'package-lock.json', 'README.md', 'PROXY-RESEARCH.md'].includes(relativePath)) {
        response.writeHead(404);
        return response.end('Not found');
      }
      let details;
      try {
        details = await stat(filename);
      } catch {
        response.writeHead(404);
        return response.end('Not found');
      }
      if (!details.isFile()) {
        response.writeHead(404);
        return response.end('Not found');
      }
      response.writeHead(200, {
        'Content-Type': mimeTypes.get(path.extname(filename).toLowerCase()) || 'application/octet-stream',
        'Content-Length': details.size,
        'X-Content-Type-Options': 'nosniff'
      });
      if (request.method === 'HEAD') return response.end();
      createReadStream(filename).pipe(response);
    } catch (error) {
      if (error instanceof HttpError) return json(response, error.status, { error: error.message });
      console.error('Request failed:', error);
      return json(response, 500, { error: 'The request could not be completed.' });
    }
  };
}

function usersInRoom(members) {
  return [...members.values()].map(({ id, username }) => ({ id, username }));
}

function send(socket, value) {
  if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(value));
}

function cleanChatText(value) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, 500);
}

function cleanDesktopUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) return '';
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
}

async function persistDesktop(db, windows, settings) {
  await db.collection('sharedDesktop').updateOne(
    { _id: 'main' },
    { $set: { windows: [...windows.values()], settings, updatedAt: new Date() } },
    { upsert: true }
  );
}

async function attachRoom(server, db, collections) {
  const webSockets = new WebSocketServer({ noServer: true, maxPayload: MAX_BODY_BYTES });
  const members = new Map();
  const connections = new Map();
  const pcMembers = new Map();
  const pcWindows = new Map();
  const lastChatAt = new Map();
  let pcSettings = null;

  const saved = await db.collection('sharedDesktop').findOne({ _id: 'main' });
  pcSettings = cleanDesktopSettings(saved?.settings);
  for (const candidate of saved?.windows || []) {
    const record = cleanWindow(candidate);
    if (record && pcWindows.size < 32) pcWindows.set(record.sharedId, record);
  }

  const broadcast = (value, exceptId = null) => {
    for (const [id, socket] of connections) if (id !== exceptId) send(socket, value);
  };
  const presence = () => [...pcMembers.values()];

  async function handleMessage(socket, id, user, raw) {
    let input;
    try {
      input = JSON.parse(raw.toString());
    } catch {
      return;
    }
    if (!input || typeof input !== 'object') return;

    if (input.type === 'chat') {
      const now = Date.now();
      if (now - (lastChatAt.get(id) || 0) < 650) return;
      const text = cleanChatText(input.text);
      if (!text) return;
      lastChatAt.set(id, now);
      const message = { id, messageId: randomUUID(), username: user.username, userId: user.id, text, time: now };
      await collections.messages.insertOne({ ...message, createdAt: new Date(now) });
      broadcast({ type: 'chat', ...message });
      return;
    }

    if (input.type === 'pc-join') {
      if (pcSettings === null) pcSettings = cleanDesktopSettings(input.settings);
      if (!pcMembers.has(id) && pcWindows.size === 0 && Array.isArray(input.windows)) {
        for (const candidate of input.windows.slice(0, 32)) {
          const record = cleanWindow(candidate);
          if (record) pcWindows.set(record.sharedId, record);
        }
      }
      pcMembers.set(id, { id, username: user.username });
      await persistDesktop(db, pcWindows, pcSettings);
      send(socket, { type: 'pc-state', windows: [...pcWindows.values()], settings: pcSettings, users: presence() });
      broadcast({ type: 'pc-presence', users: presence() }, id);
      return;
    }
    if (input.type === 'pc-leave') {
      if (pcMembers.delete(id)) broadcast({ type: 'pc-presence', users: presence() });
      return;
    }
    if (input.type !== 'pc-action' || !pcMembers.has(id)) return;
    const action = input.action;
    if (!action || typeof action.type !== 'string') return;
    if (action.type === 'desktop-settings') {
      const settings = cleanDesktopSettings(action.settings);
      if (!settings) return;
      pcSettings = settings;
      await persistDesktop(db, pcWindows, pcSettings);
      broadcast({ type: 'pc-action', action: { type: 'desktop-settings', settings } }, id);
      return;
    }
    if (action.type === 'window-open') {
      const record = cleanWindow(action);
      if (!record || (pcWindows.size >= 32 && !pcWindows.has(record.sharedId))) return;
      pcWindows.set(record.sharedId, record);
      await persistDesktop(db, pcWindows, pcSettings);
      broadcast({ type: 'pc-action', action: { ...record, type: 'window-open' } }, id);
      return;
    }
    if (typeof action.sharedId !== 'string' || action.sharedId.length > 80) return;
    if (action.type === 'window-close') {
      pcWindows.delete(action.sharedId);
      await persistDesktop(db, pcWindows, pcSettings);
      broadcast({ type: 'pc-action', action: { type: 'window-close', sharedId: action.sharedId } }, id);
      return;
    }
    const record = pcWindows.get(action.sharedId);
    if (!record) return;
    if (action.type === 'browser-navigate') {
      if (record.appName !== 'browser') return;
      const url = cleanDesktopUrl(action.url);
      if (!url) return;
      record.url = url;
    } else if (action.type === 'window-minimize') record.minimized = true;
    else if (action.type === 'window-restore') record.minimized = false;
    else if (action.type === 'window-maximize') record.maximized = !!action.maximized;
    else if (action.type === 'window-focus') {
      for (const window of pcWindows.values()) window.focused = window.sharedId === record.sharedId;
    } else if (action.type === 'window-geometry') {
      const geometry = action.geometry;
      if (!geometry || !['left', 'top', 'width', 'height'].every(key => Number.isFinite(Number(geometry[key])))) return;
      record.geometry = Object.fromEntries(['left', 'top', 'width', 'height'].map(key => [key, Math.max(0, Math.min(1, Number(geometry[key])))]));
    } else return;
    await persistDesktop(db, pcWindows, pcSettings);
    broadcast({ type: 'pc-action', action: {
      type: action.type,
      sharedId: record.sharedId,
      ...(action.type === 'browser-navigate' ? { url: record.url } : {}),
      ...(action.type === 'window-maximize' ? { maximized: record.maximized } : {}),
      ...(action.type === 'window-geometry' ? { geometry: record.geometry } : {})
    } }, id);
  }

  server.on('upgrade', async (request, socket, head) => {
    let url;
    try {
      url = new URL(request.url, `http://${request.headers.host || 'localhost'}`);
      if (url.pathname !== '/ws') throw new Error('Unknown WebSocket route');
      const origin = request.headers.origin;
      if (!origin) throw new Error('WebSocket Origin is required');
      const originUrl = new URL(origin);
      if (!['http:', 'https:'].includes(originUrl.protocol) || originUrl.host !== request.headers.host) throw new Error('Invalid WebSocket origin');
      const current = await readSession(request, collections);
      if (!current) {
        socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');
        return socket.destroy();
      }
      webSockets.handleUpgrade(request, socket, head, client => webSockets.emit('connection', client, current.user));
    } catch {
      socket.write('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
      socket.destroy();
    }
  });

  webSockets.on('connection', async (socket, mongoUser) => {
    const id = randomUUID();
    const user = { id: mongoUser._id.toString(), username: mongoUser.username };
    members.set(id, user);
    connections.set(id, socket);
    lastChatAt.delete(id);
    let queue = Promise.resolve();
    socket.on('message', raw => {
      queue = queue.then(() => handleMessage(socket, id, user, raw)).catch(error => {
        console.error('Room message failed:', error);
        socket.close(1011, 'Room message failed');
      });
    });
    socket.on('close', () => {
      members.delete(id);
      connections.delete(id);
      lastChatAt.delete(id);
      if (pcMembers.delete(id)) broadcast({ type: 'pc-presence', users: presence() });
      broadcast({ type: 'leave', id });
    });
    try {
      const messages = await collections.messages.find({}, { projection: { _id: 0, id: 1, messageId: 1, userId: 1, username: 1, text: 1, time: 1 } })
        .sort({ time: -1 }).limit(MAX_CHAT_HISTORY).toArray();
      if (socket.readyState !== WebSocket.OPEN) return;
      send(socket, { type: 'welcome', id, users: usersInRoom(members), messages: messages.reverse().map(message => ({ ...message, userId: message.userId?.toString() })) });
      broadcast({ type: 'join', user: { id, username: user.username } }, id);
    } catch (error) {
      console.error('Could not load chat history:', error);
      socket.close(1011, 'Could not load room');
      members.delete(id);
      connections.delete(id);
      return;
    }
  });

  return webSockets;
}

async function start() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI must be set in the server environment.');
  const client = new MongoClient(uri, { maxPoolSize: 20, serverSelectionTimeoutMS: 10000 });
  await client.connect();
  const db = client.db(process.env.MONGODB_DB || 'kdeplasma_recreation');
  const collections = {
    users: db.collection('users'),
    sessions: db.collection('sessions'),
    messages: db.collection('messages')
  };
  await Promise.all([
    collections.users.createIndex({ usernameKey: 1 }, { unique: true }),
    collections.sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    collections.messages.createIndex({ time: -1 })
  ]);
  const server = createServer(createHttpHandler(db));
  const webSockets = await attachRoom(server, db, collections);
  const port = Number(process.env.PORT) || 3000;
  server.listen(port, () => console.log(`Plasma server listening on port ${port}`));
  const shutdown = async () => {
    server.close();
    webSockets.close();
    await client.close();
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  start().catch(error => {
    console.error('Could not start Plasma server:', error.message);
    process.exitCode = 1;
  });
}
