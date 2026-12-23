// Google-only HTML relay for the separate experiment. No desktop integration.
export function mountGoogleTest({ frame, status, external }) {
  const channel = crypto.randomUUID();
  let controller;
  let currentQuery = '';
  function blank(message) {
    const doc = document.implementation.createHTMLDocument('Google test');
    doc.body.textContent = message;
    doc.body.style.cssText = 'margin:40px;background:#211a2b;color:#ddd1e9;font:16px/1.7 system-ui';
    frame.srcdoc = '<!doctype html>' + doc.documentElement.outerHTML;
  }
  async function load(query = '') {
    currentQuery = query;
    controller?.abort(); controller = new AbortController();
    const signal = controller.signal;
    status.textContent = query ? 'Fetching Google results…' : 'Fetching Google homepage…';
    blank('Connecting to Google…');
    try {
      const response = await fetch('/api/google-test' + (query ? '?q=' + encodeURIComponent(query) : ''), { signal, cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Google test failed.');
      if (signal.aborted) return;
      const doc = new DOMParser().parseFromString(data.html, 'text/html');
      // A non-scripted Google view tests the actual upstream form/HTML instead of
      // running account/tracking programs on a same-origin proxy document.
      doc.querySelectorAll('script, base, meta[http-equiv="refresh" i]').forEach(el => el.remove());
      const base = doc.createElement('base'); base.href = data.url;
      const bridge = doc.createElement('script');
      bridge.textContent = '(' + googleNavigation.toString() + ')(' + JSON.stringify(channel) + ',' + JSON.stringify(location.origin) + ');';
      doc.head.prepend(base, bridge);
      external.href = data.url;
      frame.srcdoc = '<!doctype html>' + doc.documentElement.outerHTML;
      status.textContent = 'HTTP ' + data.upstreamStatus + ' · ' + data.title + ' · ' + Math.round(data.bytes / 1024) + ' KB · isolated HTML view';
      document.body.dataset.testResult = 'fetched';
    } catch (error) {
      if (signal.aborted) return;
      status.textContent = 'Failed · ' + error.message;
      document.body.dataset.testResult = 'failed';
      blank(error.message + ' Use “Open directly” above.');
    }
  }
  function onMessage(event) {
    if (event.source !== frame.contentWindow || event.data?.channel !== channel) return;
    if (event.data.type === 'search' && typeof event.data.query === 'string' && event.data.query.length <= 240) load(event.data.query);
    if (event.data.type === 'notice') status.textContent = 'This test supports Google homepage and search only. Use “Open directly” for other features.';
  }
  window.addEventListener('message', onMessage);
  window.addEventListener('pagehide', () => { controller?.abort(); window.removeEventListener('message', onMessage); }, { once: true });
  return { load, reload: () => load(currentQuery) };
}

function googleNavigation(channel, parentOrigin) {
  const send = (type, query) => parent.postMessage({channel,type,query}, parentOrigin);
  document.addEventListener('submit', event => {
    event.preventDefault(); event.stopImmediatePropagation();
    const form = event.target;
    const input = form.querySelector('[name="q"]');
    if (input && form.method.toLowerCase() === 'get') send('search', input.value);
    else send('notice');
  }, true);
  document.addEventListener('click', event => {
    const link = event.target.closest?.('a[href]');
    if (!link) return;
    event.preventDefault();
    const url = new URL(link.href);
    if (['www.google.com','google.com'].includes(url.hostname) && url.pathname === '/search') send('search', url.searchParams.get('q') || '');
    else send('notice');
  }, true);
}
