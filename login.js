// Local demonstration greeter; not a security boundary or OS authentication.
export function installLogin({ onLogin }) {
  const screen = document.querySelector('#plasma-login');
  const desktop = document.querySelector('.desktop');
  // Reuse the current desktop background, including a saved custom wallpaper.
  const wallpaper = getComputedStyle(desktop);
  screen.style.setProperty('--login-wallpaper', wallpaper.backgroundImage);
  screen.style.setProperty('--login-wallpaper-color', wallpaper.backgroundColor);
  const form = document.querySelector('#login-form');
  const password = document.querySelector('#login-password');
  const error = document.querySelector('#login-error');
  const other = document.querySelector('#login-other');
  const otherButton = screen.querySelector('[data-login-action="other"]');
  const dialog = document.querySelector('#login-confirm');
  const state = document.querySelector('#login-system-state');
  let pendingAction = null;
  let systemState = 'awake';
  let authenticated = false;
  let countdownTimer = 0;
  // The existing file manager uses /home/plasma; this is that local account.
  document.querySelector('#login-username').textContent = 'plasma';
  const timeFormat = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  const dateFormat = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  function tick() {
    const now = new Date();
    document.querySelector('#login-time').textContent = timeFormat.format(now);
    document.querySelector('#login-date').textContent = dateFormat.format(now);
  }
  tick();
  const clockTimer = setInterval(tick, 1000);
  function resetForm() {
    password.value = '';
    password.removeAttribute('aria-invalid');
    error.textContent = '';
  }
  function focusPassword() { if (!authenticated && systemState === 'awake') password.focus({ preventScroll: true }); }
  function setOther(open) {
    other.hidden = !open;
    otherButton.setAttribute('aria-expanded', String(open));
    if (open) other.querySelector('select').focus();
  }
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (authenticated || systemState !== 'awake') return;
    if (password.value !== 'plasma') {
      error.textContent = 'Login failed. Incorrect password.';
      password.setAttribute('aria-invalid', 'true');
      password.value = '';
      focusPassword();
      return;
    }
    authenticated = true;
    resetForm();
    clearInterval(clockTimer);
    screen.classList.add('is-leaving');
    screen.inert = true;
    desktop.inert = false;
    desktop.removeAttribute('aria-hidden');
    onLogin({session: document.querySelector('#login-session').value});
    setTimeout(() => { screen.hidden = true; document.activeElement?.blur(); }, 230);
  });
  password.addEventListener('input', () => { error.textContent = ''; password.removeAttribute('aria-invalid'); });
  const systemMessage = document.querySelector('#login-system-message');
  function showState(mode) {
    systemState = mode;
    resetForm();
    setOther(false);
    screen.classList.remove('system-countdown');
    for (const node of screen.children) if (node !== state) node.inert = true;
    state.hidden = false;
    state.setAttribute('aria-label', mode === 'sleep' ? 'Wake up' : mode === 'off' ? 'Power On' : 'System status');
    systemMessage.textContent = mode === 'off' ? 'Powered off · Click or press Enter to start' : '';
    state.focus();
  }
  function beginPowerCountdown(mode, fromDesktop = false) {
    if (mode !== 'shutdown' && mode !== 'restart') return;
    if (fromDesktop) {
      authenticated = false;
      screen.hidden = false;
      screen.classList.remove('is-leaving');
      screen.inert = false;
      desktop.inert = true;
      desktop.setAttribute('aria-hidden', 'true');
    }
    clearInterval(countdownTimer);
    systemState = mode;
    resetForm();
    setOther(false);
    tick();
    screen.classList.add('system-countdown');
    for (const node of screen.children) if (node !== state) node.inert = true;
    state.hidden = false;
    state.setAttribute('aria-label', mode === 'shutdown' ? 'Shutting down' : 'Restarting');
    state.focus();
    let seconds = 10;
    const updateMessage = () => {
      const actionText = mode === 'shutdown' ? 'Shutting down' : 'Restarting';
      systemMessage.textContent = actionText + ' in ' + seconds + (seconds === 1 ? ' second…' : ' seconds…');
    };
    updateMessage();
    countdownTimer = setInterval(() => {
      seconds -= 1;
      if (seconds > 0) { updateMessage(); return; }
      clearInterval(countdownTimer);
      countdownTimer = 0;
      if (mode === 'shutdown') {
        systemState = 'off';
        state.setAttribute('aria-label', 'Power On');
        systemMessage.textContent = 'Powered off · Click or press Enter to start';
        return;
      }
      // A restart is a cold boot: clear the session and run the Fedora boot again.
      location.reload();
    }, 1000);
  }
  function wake() {
    if (systemState === 'awake' || systemState === 'shutdown' || systemState === 'restart') return;
    if (systemState === 'off') { location.reload(); return; }
    systemState = 'awake';
    screen.classList.remove('system-countdown');
    state.hidden = true;
    for (const node of screen.children) node.inert = false;
    tick();
    focusPassword();
  }
  state.addEventListener('click', wake);
  screen.addEventListener('keydown', (event) => {
    if (systemState === 'shutdown' || systemState === 'restart') { event.preventDefault(); return; }
    if (systemState !== 'awake') {
      if (event.key !== 'Tab') { event.preventDefault(); wake(); }
      return;
    }
    if (event.key === 'Escape' && !other.hidden) { setOther(false); otherButton.focus(); }
  });
  window.addEventListener('plasma:power-action', (event) => beginPowerCountdown(event.detail?.action, true));
  screen.querySelectorAll('[data-login-action]').forEach((button) => {
    button.addEventListener('click', () => {
      const action = button.dataset.loginAction;
      if (action === 'other') { setOther(other.hidden); return; }
      if (action === 'sleep') { showState('sleep'); return; }
      pendingAction = action;
      const title = action === 'restart' ? 'Restart' : 'Shut Down';
      document.querySelector('#login-confirm-title').textContent = title;
      document.querySelector('#login-confirm-copy').textContent = action === 'restart' ? 'Restart this Plasma session?' : 'Shut down this Plasma session?';
      document.querySelector('#login-confirm-ok').textContent = title;
      dialog.returnValue = '';
      dialog.showModal();
    });
  });
  dialog.addEventListener('close', () => {
    if (dialog.returnValue !== 'confirm') return;
    beginPowerCountdown(pendingAction);
    pendingAction = null;
  });
  requestAnimationFrame(focusPassword);
  // Fedora boot sequence announces screenshot readiness after the greeter appears.
}
