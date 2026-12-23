import { closeRoom, subscribeRoom } from './room-client.js';
import { currentUser, register, signIn, signOut } from './auth-client.js';

const ICON = 'assets/apps/neochat-logo.png';
const ROOM_NAME = 'Plasma Room';
const ROOM_ALIAS = '#plasma:local';
const ROOM_TOPIC = 'Everyone using this Plasma desktop right now.';
const EMOJI = ['😀', '😂', '😍', '👍', '🎉', '❤️', '🤔', '😢', '🔥', '👋', '🙏', '😎'];

const icon = (name, label = '') => '<i class="nc-i nc-i-' + name + '"' + (label ? '' : ' aria-hidden="true"') + '></i>';

// NeoChat colours each sender's name from their user id.
function nameColor(name) {
  let hash = 0;
  for (const char of name || 'guest') hash = (hash * 31 + char.codePointAt(0)) >>> 0;
  return 'hsl(' + (hash % 360) + ' 70% var(--nc-name-lightness))';
}

function initials(name) {
  const clean = String(name || 'Guest').replace(/^@/, '');
  return clean.slice(0, 1).toUpperCase();
}

function avatar(username, size = '') {
  const holder = document.createElement('span');
  holder.className = 'nc-avatar ' + size;
  holder.textContent = initials(username);
  holder.style.setProperty('--nc-avatar-color', nameColor(username));
  return holder;
}

function profileLink(username, child) {
  const profile = document.createElement('span');
  profile.className = 'nc-profile-link';
  if (username) profile.title = '@' + username;
  profile.append(child);
  return profile;
}

const markup = () => '<section class="messenger-app nc" aria-label="NeoChat">'
  + '<header class="nc-head-left"><h1 data-rooms-title>Rooms</h1><input class="nc-room-search" data-room-search type="search" placeholder="Filter rooms…" aria-label="Filter rooms" hidden><button class="nc-tool" type="button" data-search-toggle title="Search" aria-label="Search">' + icon('search') + '</button></header>'
  + '<header class="nc-head-right"><h2>' + ROOM_NAME + '</h2><button class="nc-account-toggle" type="button" data-account-toggle data-account-action>Sign in</button><button class="nc-tool is-checked" type="button" data-drawer-toggle title="Room information" aria-label="Room information" aria-pressed="true">' + icon('drawer') + '</button></header>'
  + '<nav class="nc-spaces" aria-label="Spaces"><button class="nc-space is-current" type="button" title="Home" aria-current="true">' + icon('home') + '</button><span class="nc-space-sep"></span></nav>'
  + '<aside class="nc-roomlist" aria-label="Rooms"><div class="nc-section"><span>Normal</span><hr><button type="button" class="nc-section-toggle" data-section-toggle aria-expanded="true" title="Collapse section">' + icon('up') + '</button></div>'
  + '<div class="nc-rooms" data-rooms><button class="nc-room is-current" type="button" data-room-entry><span class="nc-avatar nc-room-avatar" aria-hidden="true">P</span><span class="nc-room-text"><strong>' + ROOM_NAME + '</strong><small data-room-preview>No messages yet</small></span><span class="nc-unread" data-unread hidden></span></button></div>'
  + '<p class="nc-placeholder" data-no-rooms hidden>No rooms found</p></aside>'
  + '<section class="nc-timeline-wrap" aria-label="Room messages"><div class="nc-banner" data-room-status role="status">Connecting…</div><div class="nc-timeline" data-messages aria-live="polite"><div class="nc-placeholder nc-timeline-empty" data-empty>Joining the room…</div></div><button class="nc-jump" type="button" data-jump title="Jump to latest message" hidden>' + icon('down') + '</button></section>'
  + '<aside class="nc-drawer" data-drawer aria-label="Room information"><div class="nc-drawer-head"><span class="nc-avatar nc-room-avatar nc-avatar-lg" aria-hidden="true">P</span><div><strong>' + ROOM_NAME + '</strong><small>' + ROOM_ALIAS + '</small></div></div><p class="nc-topic">' + ROOM_TOPIC + '</p><div class="nc-drawer-label">Members <span data-count>0</span></div><div class="nc-members" data-people></div></aside>'
  + '<footer class="nc-account" data-account></footer>'
  + '<form class="nc-compose" data-compose><div class="nc-emoji-popup" data-emoji-popup hidden>' + EMOJI.map(e => '<button type="button" data-emoji>' + e + '</button>').join('') + '</div><input data-message-input type="text" maxlength="500" placeholder="Send a message…" aria-label="Send a message" autocomplete="off"><button class="nc-tool" type="button" data-emoji-toggle title="Add an emoji" aria-label="Add an emoji">' + icon('smiley') + '</button><button class="nc-tool" type="submit" data-send title="Send message" aria-label="Send message">' + icon('send') + '</button></form>'
  + '<dialog class="nc-auth-dialog" data-auth-dialog><form data-auth-form><h2 data-auth-title>Sign in</h2><p class="nc-auth-hint">Create an account to chat and share this desktop.</p><label>Username<input name="username" minlength="3" maxlength="32" autocomplete="username" required></label><label>Password<input name="password" type="password" minlength="12" maxlength="128" autocomplete="current-password" required></label><p class="nc-auth-error" data-auth-error role="alert"></p><div class="nc-auth-actions"><button type="button" data-auth-mode="login" aria-pressed="true">Sign in</button><button type="button" data-auth-mode="register" aria-pressed="false">Create account</button></div><div class="nc-auth-footer"><button type="button" data-auth-close>Cancel</button><button class="nc-primary" type="submit" data-auth-submit>Sign in</button></div></form></dialog>'
  + '</section>';

export const messengerApp = {
  title: ROOM_NAME + ' — NeoChat',
  icon: ICON,
  render: markup,
  mount(element) {
    const root = element.querySelector('.messenger-app');
    const $ = selector => root.querySelector(selector);
    const messages = $('[data-messages]');
    const empty = $('[data-empty]');
    const people = $('[data-people]');
    const count = $('[data-count]');
    const status = $('[data-room-status]');
    const form = $('[data-compose]');
    const input = $('[data-message-input]');
    const sendButton = $('[data-send]');
    const preview = $('[data-room-preview]');
    const unread = $('[data-unread]');
    const jump = $('[data-jump]');
    const drawerToggle = $('[data-drawer-toggle]');
    const emojiPopup = $('[data-emoji-popup]');
    const authDialog = $('[data-auth-dialog]');
    const authForm = $('[data-auth-form]');
    const authError = $('[data-auth-error]');
    const users = new Map();
    const renderedMessageIds = new Set();
    let connection = null;
    let openingConnection = null;
    let currentAccount = null;
    let authGeneration = 0;
    let authMode = 'login';
    let socket = { id: null };
    let connected = false;
    let disposed = false;
    let unreadCount = 0;
    let lastAuthor = null;
    let lastDay = null;

    // Room info drawer, collapsed by default on narrow windows.
    const setDrawer = open => {
      root.classList.toggle('drawer-closed', !open);
      drawerToggle.classList.toggle('is-checked', open);
      drawerToggle.setAttribute('aria-pressed', String(open));
    };
    setDrawer(root.getBoundingClientRect().width >= 860 || root.getBoundingClientRect().width === 0);
    drawerToggle.addEventListener('click', () => setDrawer(root.classList.contains('drawer-closed')));

    // Header search turns "Rooms" into a filter field.
    const search = $('[data-room-search]');
    const roomsTitle = $('[data-rooms-title]');
    const filterRooms = () => {
      const match = ROOM_NAME.toLowerCase().includes(search.value.trim().toLowerCase());
      $('[data-room-entry]').hidden = !match;
      $('[data-no-rooms]').hidden = match;
    };
    $('[data-search-toggle]').addEventListener('click', () => {
      const opening = search.hidden;
      search.hidden = !opening;
      roomsTitle.hidden = opening;
      if (opening) search.focus(); else { search.value = ''; filterRooms(); }
    });
    search.addEventListener('input', filterRooms);
    search.addEventListener('keydown', event => { if (event.key === 'Escape') $('[data-search-toggle]').click(); });

    $('[data-section-toggle]').addEventListener('click', event => {
      const button = event.currentTarget;
      const open = button.getAttribute('aria-expanded') !== 'true';
      button.setAttribute('aria-expanded', String(open));
      button.title = open ? 'Collapse section' : 'Expand section';
      $('[data-rooms]').hidden = !open;
    });

    $('[data-room-entry]').addEventListener('click', () => input.focus());

    // Signed-in account in the bottom-left corner.
    const account = $('[data-account]');
    const renderAccount = user => {
      account.replaceChildren();
      const name = user?.username;
      account.append(profileLink(name, avatar(name, 'nc-avatar-md')));
      const text = document.createElement('div');
      text.className = 'nc-account-text';
      const strong = document.createElement('strong');
      strong.textContent = name || 'Guest';
      const small = document.createElement('small');
      small.textContent = name ? 'Signed in' : 'Sign in to chat';
      text.append(strong, small);
      account.append(text);
      const action = document.createElement('button');
      action.className = 'nc-account-action';
      action.type = 'button';
      action.dataset.accountAction = '';
      action.textContent = name ? 'Sign out' : 'Sign in';
      account.append(action);
      $('[data-account-toggle]').textContent = name ? 'Sign out' : 'Sign in';
    };
    renderAccount(null);
    root.addEventListener('click', async event => {
      if (!event.target.closest('[data-account-action]')) return;
      if (!currentAccount) {
        authError.textContent = '';
        authDialog.showModal();
        return;
      }
      const generation = ++authGeneration;
      try {
        await signOut();
        if (generation !== authGeneration) return;
        connection?.leave();
        connection = null;
        closeRoom();
        currentAccount = null;
        users.clear();
        renderPeople();
        renderAccount(null);
        window.dispatchEvent(new Event('plasma:auth-changed'));
        setStatus('Sign in to join the room.', false);
      } catch (error) {
        if (generation === authGeneration) setStatus(error.message || 'Could not sign out.', false);
      }
    });

    function setAuthMode(mode) {
      authMode = mode;
      $('[data-auth-title]').textContent = mode === 'register' ? 'Create account' : 'Sign in';
      $('[data-auth-submit]').textContent = mode === 'register' ? 'Create account' : 'Sign in';
      $('[data-auth-mode="login"]').setAttribute('aria-pressed', String(mode === 'login'));
      $('[data-auth-mode="register"]').setAttribute('aria-pressed', String(mode === 'register'));
      authForm.elements.password.autocomplete = mode === 'register' ? 'new-password' : 'current-password';
      authError.textContent = '';
    }
    authDialog.addEventListener('click', event => {
      const modeButton = event.target.closest('[data-auth-mode]');
      if (modeButton) setAuthMode(modeButton.dataset.authMode);
      if (event.target.closest('[data-auth-close]')) authDialog.close();
    });
    authForm.addEventListener('submit', async event => {
      event.preventDefault();
      const generation = ++authGeneration;
      const submit = $('[data-auth-submit]');
      submit.disabled = true;
      authError.textContent = '';
      const data = new FormData(authForm);
      try {
        currentAccount = authMode === 'register'
          ? await register(data.get('username').trim(), data.get('password'))
          : await signIn(data.get('username').trim(), data.get('password'));
        if (generation !== authGeneration) return;
        authForm.reset();
        authDialog.close();
        renderAccount(currentAccount);
        window.dispatchEvent(new Event('plasma:auth-changed'));
        await connectRoom();
      } catch (error) {
        if (generation === authGeneration) authError.textContent = error.message || 'Could not authenticate.';
      } finally {
        if (generation === authGeneration) submit.disabled = false;
      }
    });

    // Emoji picker
    $('[data-emoji-toggle]').addEventListener('click', () => { emojiPopup.hidden = !emojiPopup.hidden; });
    emojiPopup.addEventListener('click', event => {
      const button = event.target.closest('[data-emoji]');
      if (!button) return;
      const start = input.selectionStart ?? input.value.length;
      input.setRangeText(button.textContent, start, input.selectionEnd ?? start, 'end');
      emojiPopup.hidden = true;
      input.focus();
      updateSend();
    });

    function updateSend() { sendButton.disabled = !connected || !input.value.trim(); }
    input.addEventListener('input', updateSend);

    function setStatus(label, online) {
      if (!status.isConnected) return;
      connected = online;
      status.hidden = online;
      status.textContent = label;
      updateSend();
    }

    function renderPeople() {
      people.replaceChildren();
      count.textContent = String(users.size);
      for (const user of users.values()) {
        const item = document.createElement('div');
        item.className = 'nc-member';
        item.append(profileLink(user.username, avatar(user.username, 'nc-avatar-sm')));
        const name = document.createElement('span');
        name.className = 'nc-member-name';
        name.textContent = user.username || 'Guest';
        item.append(name);
        if (user.id === socket.id) {
          const you = document.createElement('small');
          you.textContent = 'You';
          item.append(you);
        }
        people.append(item);
      }
    }

    const nearBottom = () => messages.scrollHeight - messages.scrollTop - messages.clientHeight < 60;
    messages.addEventListener('scroll', () => {
      jump.hidden = nearBottom();
      if (nearBottom()) { unreadCount = 0; unread.hidden = true; }
    });
    jump.addEventListener('click', () => { messages.scrollTop = messages.scrollHeight; });

    function dayLabel(date) {
      const today = new Date();
      const yesterday = new Date(Date.now() - 86400000);
      if (date.toDateString() === today.toDateString()) return 'Today';
      if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
      return new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(date);
    }

    function addMessage(message) {
      if (message.messageId && renderedMessageIds.has(message.messageId)) return;
      if (message.messageId) {
        renderedMessageIds.add(message.messageId);
        if (renderedMessageIds.size > 300) renderedMessageIds.delete(renderedMessageIds.values().next().value);
      }
      empty?.remove();
      const stick = nearBottom();
      const date = new Date(message.time || Date.now());
      const day = date.toDateString();
      if (day !== lastDay) {
        const separator = document.createElement('div');
        separator.className = 'nc-day';
        separator.innerHTML = '<span></span>';
        separator.firstChild.textContent = dayLabel(date);
        messages.append(separator);
        lastDay = day;
        lastAuthor = null;
      }
      const name = message.username || 'Guest';
      const continued = lastAuthor === (message.id + '|' + name);
      lastAuthor = message.id + '|' + name;

      const row = document.createElement('article');
      row.className = 'nc-message' + (continued ? ' is-continued' : '');
      const side = document.createElement('div');
      side.className = 'nc-message-side';
      if (!continued) side.append(profileLink(message.username, avatar(message.username, 'nc-avatar-md')));
      const bubble = document.createElement('div');
      bubble.className = 'nc-bubble';
      const time = document.createElement('time');
      time.dateTime = date.toISOString();
      time.textContent = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' }).format(date);
      if (!continued) {
        const head = document.createElement('div');
        head.className = 'nc-bubble-head';
        const author = document.createElement('strong');
        author.textContent = name;
        author.style.color = nameColor(message.username);
        head.append(author, time);
        bubble.append(head);
      }
      const text = document.createElement('p');
      text.textContent = message.text;
      bubble.append(text);
      if (continued) bubble.append(time);
      row.append(side, bubble);
      messages.append(row);

      preview.textContent = name + ': ' + message.text;
      if (stick || message.id === socket.id) messages.scrollTop = messages.scrollHeight;
      else { unreadCount++; unread.textContent = String(unreadCount); unread.hidden = false; jump.hidden = false; }
      while (messages.querySelectorAll('.nc-message').length > 150) {
        const first = messages.querySelector('.nc-message');
        if (first.previousElementSibling?.classList.contains('nc-day')) first.previousElementSibling.remove();
        first.remove();
      }
    }

    function onRoomMessage(message) {
      if (message.type === 'welcome') {
        users.clear();
        for (const user of message.users || []) users.set(user.id, user);
        socket.id = message.id;
        setStatus('Connected', true);
        if (empty) empty.textContent = 'No messages yet. Say hello!';
        renderPeople();
        for (const previous of message.messages || []) addMessage(previous);
      } else if (message.type === 'join') {
        users.set(message.user.id, message.user);
        renderPeople();
      } else if (message.type === 'leave') {
        users.delete(message.id);
        renderPeople();
      } else if (message.type === 'chat') addMessage(message);
    }

    form.addEventListener('submit', event => {
      event.preventDefault();
      const text = input.value.trim();
      if (!text) return;
      if (!connected || !connection) { setStatus('NeoChat is offline. Please check your network connection.', false); return; }
      connection.send({ type: 'chat', text });
      input.value = '';
      emojiPopup.hidden = true;
      updateSend();
      input.focus();
    });

    async function connectRoom() {
      if (!currentAccount || disposed || connection || openingConnection) return;
      setStatus('Connecting…', false);
      openingConnection = subscribeRoom(event => {
        if (event.type === 'message') onRoomMessage(event.message || {});
        else if (event.type === 'reconnect') {
          setStatus('Connected', true);
        } else if (event.type === 'close') {
          setStatus('Disconnected. Reopen NeoChat to reconnect.', false);
        }
      }).then(channel => {
        if (disposed) { channel.leave(); return; }
        connection = channel;
      }).catch(error => {
        setStatus(error?.message || 'Could not connect', false);
        if (empty) empty.textContent = 'Could not connect to the room. Try reopening NeoChat.';
      }).finally(() => { openingConnection = null; });
      await openingConnection;
    }

    setStatus('Checking account…', false);
    const initialAuthGeneration = authGeneration;
    currentUser().then(async user => {
      if (disposed || initialAuthGeneration !== authGeneration) return;
      currentAccount = user;
      renderAccount(user);
      if (user) await connectRoom();
      else setStatus('Sign in to join the room.', false);
    }).catch(error => {
      setStatus(error.message || 'Could not check account status.', false);
    });

    return () => {
      disposed = true;
      connected = false;
      connection?.leave();
    };
  }
};
