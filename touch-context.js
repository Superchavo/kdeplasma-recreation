// Translate stationary touch holds into the same contextmenu events as a mouse.
export function installTouchContextMenus(desktop) {
  const pointers = new Set();
  let hold = null;
  let timer = 0;
  let blocked = null;
  const excluded = 'input,textarea,select,[contenteditable]:not([contenteditable="false"]),canvas,.kp-overlay,.kp-resize,.desktop-context,.plasma-extra-menu,[role="menu"]';
  const eligible = target => target instanceof Element && desktop.contains(target) && !desktop.inert && !target.closest(excluded) && !target.closest('[inert],[hidden]');
  function cancel() { clearTimeout(timer); hold = null; }
  function open(point) {
    cancel();
    if (!point.target.isConnected || !eligible(point.target)) return;
    blocked = {...point, until: Date.now() + 1200};
    const options = {bubbles:true, cancelable:true, composed:true, view:window, button:2, buttons:0, clientX:point.x, clientY:point.y};
    // Handled events return false. Otherwise offer the desktop's existing menu.
    if (point.target.dispatchEvent(new MouseEvent('contextmenu', options))) {
      desktop.dispatchEvent(new MouseEvent('contextmenu', options));
    }
  }
  document.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch' && event.pointerType !== 'pen') return;
    pointers.add(event.pointerId);
    cancel();
    if (pointers.size !== 1) return;
    blocked = null;
    if (event.button !== 0 || !eligible(event.target)) return;
    hold = {id:event.pointerId, target:event.target, x:event.clientX, y:event.clientY};
    timer = setTimeout(() => { if (hold) open(hold); }, 550);
  }, true);
  document.addEventListener('pointermove', event => {
    if (hold && event.pointerId === hold.id && Math.hypot(event.clientX-hold.x, event.clientY-hold.y) > 10) cancel();
  }, {capture:true, passive:true});
  const finish = event => {
    pointers.delete(event.pointerId);
    if (hold?.id === event.pointerId) cancel();
  };
  document.addEventListener('pointerup', finish, true);
  document.addEventListener('pointercancel', finish, true);
  document.addEventListener('click', event => {
    // Releasing a hold must not also open the icon or activate a covered button.
    if (!blocked || Date.now() > blocked.until || event.detail === 0) return;
    if (Math.hypot(event.clientX-blocked.x, event.clientY-blocked.y) > 24) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    blocked = null;
  }, true);
  document.addEventListener('contextmenu', event => {
    // Mobile browsers may emit their own contextmenu before or after our timer.
    if (!event.isTrusted) return;
    if (hold) {
      const point = hold;
      event.preventDefault(); event.stopImmediatePropagation(); open(point);
    } else if (blocked && Date.now() <= blocked.until && Math.hypot(event.clientX-blocked.x,event.clientY-blocked.y) < 24) {
      event.preventDefault(); event.stopImmediatePropagation();
    }
  }, true);
  document.addEventListener('scroll', cancel, {capture:true, passive:true});
  window.addEventListener('blur', () => { cancel(); pointers.clear(); blocked = null; });
  window.addEventListener('resize', cancel);
  document.addEventListener('visibilitychange', () => { cancel(); pointers.clear(); });
}
