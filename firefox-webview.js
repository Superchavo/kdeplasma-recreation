// Firefox-style in-app web view. Remote pages are fetched through the project's Websim-compatible proxy.
const FIREFOX_PROXY = 'https://kde-recreation-firefox-getit.superchavoofficialscratchyt.workers.dev/?url=';
const proxyURL = target => FIREFOX_PROXY + encodeURIComponent(target);
const isWebURL = value => { try { const u = new URL(value); return ['http:', 'https:'].includes(u.protocol) && !u.username && !u.password; } catch { return false; } };

export function createFirefoxWebView(container, url, hooks = {}) {
  const frame = document.createElement('iframe');
  frame.title = 'Firefox web page: ' + url;
  frame.setAttribute('sandbox', 'allow-scripts allow-forms');
  frame.setAttribute('referrerpolicy', 'no-referrer');
  let disposed = false;
  frame.onload = () => { if (!disposed) hooks.onReady?.(); };
  frame.onerror = () => { if (!disposed) hooks.onError?.(); };
  frame.load = function (target) {
    if (disposed || !isWebURL(target)) return;
    hooks.onLoading?.();
    frame.title = 'Firefox web page: ' + target;
    frame.removeAttribute('srcdoc');
    frame.src = proxyURL(target);
  };
  container.append(frame);
  frame.load(url);
  return () => {
    disposed = true;
    frame.onload = null;
    frame.onerror = null;
    frame.remove();
  };
}
