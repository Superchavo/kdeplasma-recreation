// Deliberate simulation of session feel, not a benchmark of real X11 / Wayland.
const profiles = Object.freeze({
  wayland: Object.freeze({session:'wayland', timingScale:.92}),
  x11: Object.freeze({session:'x11', timingScale:1})
});
export function sessionProfile(session) { return profiles[session === 'x11' ? 'x11' : 'wayland']; }
export function applySessionPerformance(session) {
  const profile = sessionProfile(session);
  document.documentElement.dataset.plasmaSession = profile.session;
  document.documentElement.style.setProperty('--plasma-session-speed', String(profile.timingScale));
  return profile;
}
