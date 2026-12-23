let room = null;
let opening = null;
let reconnectTimer = null;
let reconnectAttempts = 0;
let enabled = false;
let connectedBefore = false;
const subscribers = new Set();

function notify(event) {
  for (const listener of [...subscribers]) {
    try {
      listener(event);
    } catch (error) {
      console.error('Room listener failed', error);
    }
  }
}

function openRoom() {
  if (room?.readyState === WebSocket.OPEN) return Promise.resolve(room);
  if (opening) return opening;
  const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
  const socket = new WebSocket(`${protocol}//${location.host}/ws`);
  room = socket;
  const attempt = new Promise((resolve, reject) => {
    let settled = false;
    socket.onopen = () => {
      settled = true;
      reconnectAttempts = 0;
      resolve(socket);
    };
    socket.onmessage = event => {
      try {
        const message = JSON.parse(event.data);
        notify({ type: 'message', message });
        if (message.type === 'welcome') {
          if (connectedBefore) notify({ type: 'reconnect' });
          connectedBefore = true;
        }
      } catch (error) {
        console.error('Invalid room message received', error);
      }
    };
    socket.onerror = () => {
      if (!settled) reject(new Error('Could not connect to the room.'));
    };
    socket.onclose = event => {
      if (room === socket) room = null;
      if (!settled) reject(new Error(event.reason || 'Could not connect to the room.'));
      notify({ type: 'close', event });
      if (enabled && subscribers.size) scheduleReconnect();
    };
  });
  const pending = attempt.finally(() => {
    if (opening === pending) opening = null;
  });
  opening = pending;
  return pending;
}

function scheduleReconnect() {
  if (reconnectTimer || !enabled || !subscribers.size) return;
  const delay = Math.min(1000 * (2 ** reconnectAttempts), 30000);
  reconnectAttempts++;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    openRoom().catch(() => {
      scheduleReconnect();
    });
  }, delay);
}

export async function subscribeRoom(listener) {
  if (typeof listener !== 'function') throw new TypeError('A room listener is required');
  enabled = true;
  subscribers.add(listener);
  try {
    await openRoom();
    let left = false;
    return {
      send(message) {
        if (!left && room?.readyState === WebSocket.OPEN) room.send(JSON.stringify(message));
      },
      leave() {
        if (left) return;
        left = true;
        subscribers.delete(listener);
        if (!subscribers.size) {
          enabled = false;
          connectedBefore = false;
          reconnectAttempts = 0;
          clearTimeout(reconnectTimer);
          reconnectTimer = null;
          const previous = room;
          room = null;
          opening = null;
          if (previous?.readyState === WebSocket.OPEN || previous?.readyState === WebSocket.CONNECTING) previous.close(1000, 'No room subscribers');
        }
      }
    };
  } catch (error) {
    subscribers.delete(listener);
    if (!subscribers.size) {
      enabled = false;
      const previous = room;
      room = null;
      opening = null;
      if (previous?.readyState === WebSocket.OPEN || previous?.readyState === WebSocket.CONNECTING) previous.close();
    }
    throw error;
  }
}

export function closeRoom(reason = 'Signed out') {
  enabled = false;
  clearTimeout(reconnectTimer);
  reconnectTimer = null;
  const previous = room;
  room = null;
  opening = null;
  if (previous?.readyState === WebSocket.OPEN || previous?.readyState === WebSocket.CONNECTING) previous.close(1000, reason);
  notify({ type: 'close', event: { reason } });
}
