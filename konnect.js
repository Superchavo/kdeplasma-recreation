import { subscribeRoom } from './room-client.js';

const ICON = 'assets/apps/konnect-logo.png';

export const konnectApp = {
  title: 'Konnect',
  icon: ICON,
  render: () => '<section class="konnect-app"><div class="konnect-card"><header><img src="' + ICON + '" alt=""><div><h2>Konnect</h2><span>Shared Plasma session</span></div></header><div class="konnect-state" data-konnect-status>Not connected</div><button class="konnect-connect" type="button" data-konnect-connect>Connect to shared PC</button><div class="konnect-participants" data-konnect-people></div><p class="konnect-note">Windows and desktop actions sync between connected visitors.</p></div></section>',
  mount(element, shell) {
    const root = element.querySelector('.konnect-app');
    const status = root.querySelector('[data-konnect-status]');
    const connectButton = root.querySelector('[data-konnect-connect]');
    const people = root.querySelector('[data-konnect-people]');
    let connection = null;
    let joined = false;
    let disposed = false;
    let participantList = [];

    function renderPeople() {
      people.replaceChildren();
      if (!joined) return;
      const title = document.createElement('div');
      title.className = 'konnect-people-title';
      title.textContent = 'CONNECTED · ' + participantList.length;
      people.append(title);
      participantList.forEach(user => {
        const line = document.createElement('div');
        line.className = 'konnect-person';
        const label = user.username ? '@' + user.username : 'Guest';
        if (user.username) {
          const link = document.createElement('a');
          link.href = 'https://websim.com/@' + encodeURIComponent(user.username);
          link.target = '_blank';
          link.rel = 'noopener';
          const avatar = document.createElement('img');
          avatar.src = 'https://images.websim.com/avatar/' + encodeURIComponent(user.username);
          avatar.alt = '';
          avatar.onerror = () => avatar.remove();
          link.append(avatar, document.createTextNode(label));
          line.append(link);
        } else {
          const guest = document.createElement('span');
          guest.textContent = label;
          line.append(guest);
        }
        people.append(line);
      });
    }
    function setJoined(value, message = '') {
      joined = value;
      status.textContent = message || (value ? 'Connected to shared PC' : 'Not connected');
      status.classList.toggle('is-connected', value);
      connectButton.textContent = value ? 'Leave shared PC' : 'Connect to shared PC';
      connectButton.disabled = message === 'Connecting…';
      renderPeople();
    }
    function leave() {
      if (connection && joined) connection.send({ type: 'pc-leave' });
      connection?.leave();
      connection = null;
      participantList = [];
      setJoined(false);
    }
    async function connect() {
      if (joined || connection) { leave(); return; }
      setJoined(false, 'Connecting…');
      try {
        const channel = await subscribeRoom(event => {
          if (disposed) return;
          if (event.type === 'reconnect') {
            joined = false;
            setJoined(false, 'Reconnecting…');
            connection?.send({ type: 'pc-join', windows: shell.getSharedWindows(), settings: shell.getSharedDesktopSettings() });
            return;
          }
          if (event.type === 'close') {
            connection?.leave();
            connection = null;
            setJoined(false, event.event?.reason || 'Disconnected');
            return;
          }
          const message = event.message;
          if (message.type === 'pc-state') {
            participantList = message.users || [];
            setJoined(true);
            window.dispatchEvent(new CustomEvent('konnect:state', { detail: message }));
          } else if (message.type === 'pc-presence') {
            participantList = message.users || [];
            renderPeople();
          } else if (message.type === 'pc-action') {
            window.dispatchEvent(new CustomEvent('konnect:action', { detail: message.action }));
          }
        });
        if (disposed) { channel.leave(); return; }
        connection = channel;
        connection.send({ type: 'pc-join', windows: shell.getSharedWindows(), settings: shell.getSharedDesktopSettings() });
      } catch (error) {
        connection = null;
        setJoined(false, error?.message || 'Could not connect');
      }
    }
    function sendAction(event) {
      if (joined) connection?.send({ type: 'pc-action', action: event.detail });
    }
    window.addEventListener('konnect:local-action', sendAction);
    connectButton.addEventListener('click', connect);
    return () => {
      disposed = true;
      window.removeEventListener('konnect:local-action', sendAction);
      leave();
    };
  }
};
