// Touch and assistive activation share Dolphin's existing file associations.
export function installDolphinActivation(grid, open) {
  let touchUntil = 0;
  const isTouch = event => {
    if (event.pointerType) return event.pointerType === 'touch' || event.pointerType === 'pen';
    if (event.sourceCapabilities) return Boolean(event.sourceCapabilities.firesTouchEvents);
    return Date.now() < touchUntil;
  };
  const pointerDown = event => {
    touchUntil = event.pointerType === 'touch' || event.pointerType === 'pen' ? Date.now() + 1500 : 0;
  };
  const touchStart = () => { touchUntil = Date.now() + 1500; };
  const click = event => {
    // Waiting for click (rather than touchend) leaves scrolling and long-press intact.
    if (event.ctrlKey || event.shiftKey || event.metaKey) return;
    const activateOnce = isTouch(event) ? document.documentElement.dataset.plasmaTap !== 'false' : document.documentElement.dataset.plasmaSingleClick === 'true';
    if (event.detail === 0 || (activateOnce && event.detail === 1)) open(event);
  };
  const doubleClick = event => {
    // Do not launch a second copy after two touch taps. Context-menu Open uses detail 0.
    const activatedOnce = isTouch(event) ? document.documentElement.dataset.plasmaTap !== 'false' : document.documentElement.dataset.plasmaSingleClick === 'true';
    if (event.detail >= 2 && activatedOnce) return;
    open(event);
  };
  grid.addEventListener('pointerdown', pointerDown);
  grid.addEventListener('touchstart', touchStart, { passive: true });
  grid.addEventListener('click', click);
  grid.addEventListener('dblclick', doubleClick);
  return () => {
    grid.removeEventListener('pointerdown', pointerDown);
    grid.removeEventListener('touchstart', touchStart);
    grid.removeEventListener('click', click);
    grid.removeEventListener('dblclick', doubleClick);
  };
}
