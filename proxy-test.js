import { mountGoogleTest } from './google-test-view.js';
const test = mountGoogleTest({
  frame: document.querySelector('#proxy-test-frame'),
  status: document.querySelector('#proxy-test-status'),
  external: document.querySelector('#proxy-test-external')
});
document.querySelector('#proxy-test-reload').addEventListener('click', test.reload);
test.load(new URLSearchParams(location.search).get('q') || '');
