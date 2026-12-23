let room = null;
let opening = null;
const subscribers = new Set();

function notify(event) {
  for (const listener of [...subscribers]) {
    try { listener(event); } catch (error) { console.error('Room listener failed', error); }
  }
}

export async function subscribeRoom(listener) {
  if (typeof listener !== 'function') throw new TypeError('A room listener is required');
  subscribers.add(listener);
  try {
    if (!room) {
      if (!opening) {
        if (!window.WebsimSocket?.joinRoom) throw new Error('Realtime rooms are unavailable here.');
        opening = window.WebsimSocket.joinRoom().then(joined => {
          room = joined;
          joined.onmessage = event => {
            try { notify({ type: 'message', message: JSON.parse(event.data) }); } catch {}
          };
          joined.onreconnect = () => notify({ type: 'reconnect' });
          joined.onclose = event => {
            notify({ type: 'close', event });
            if (room === joined) room = null;
          };
          return joined;
        }).finally(() => { opening = null; });
      }
      await opening;
    }
    const joined = room;
    let left = false;
    return {
      send(message) { if (!left && joined) joined.send(message); },
      leave() {
        if (left) return;
        left = true;
        subscribers.delete(listener);
        if (!subscribers.size && room === joined) {
          room = null;
          joined.leave();
        }
      }
    };
  } catch (error) {
    subscribers.delete(listener);
    throw error;
  }
}
