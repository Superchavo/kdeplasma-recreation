import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createHttpHandler, cleanDesktopSettings, cleanWindow, validatePassword, validateUsername } from '../server.js';

test('username validation enforces the supported format and length', () => {
  assert.equal(validateUsername('Plasma_1'), 'Plasma_1');
  assert.throws(() => validateUsername('ab'), /3–32/);
  assert.throws(() => validateUsername('not valid'), /3–32/);
});

test('registration passwords require 12 characters and all passwords have a maximum', () => {
  assert.equal(validatePassword('long-enough-password', true), 'long-enough-password');
  assert.throws(() => validatePassword('short', true), /12 and 128/);
  assert.throws(() => validatePassword('x'.repeat(129)), /valid password/);
});

test('shared desktop settings and windows are constrained before persistence', () => {
  assert.equal(cleanDesktopSettings(null), null);
  assert.equal(cleanDesktopSettings({ layout: 'unexpected', iconSize: 200 }).iconSize, 88);
  assert.equal(cleanWindow({ appName: 'unknown', sharedId: 'x' }), null);
  assert.deepEqual(cleanWindow({
    appName: 'browser',
    sharedId: 'window',
    url: 'javascript:alert(1)',
    geometry: { left: 2, top: -1, width: 0.5, height: 0.5 }
  }), {
    appName: 'browser',
    sharedId: 'window',
    location: '',
    minimized: false,
    maximized: false,
    focused: false,
    url: '',
    geometry: { left: 1, top: 0, width: 0.5, height: 0.5 }
  });
});

test('account registration, session lookup, and logout use an HttpOnly cookie', async () => {
  const users = new Map();
  const sessions = new Map();
  const db = {
    async command() { return { ok: 1 }; },
    collection(name) {
      if (name === 'users') return {
        async insertOne(user) {
          if (users.has(user.usernameKey)) {
            const error = new Error('Duplicate username');
            error.code = 11000;
            throw error;
          }
          const _id = String(users.size + 1);
          users.set(user.usernameKey, { ...user, _id });
          return { insertedId: _id };
        },
        async findOne(query) {
          return query.usernameKey ? users.get(query.usernameKey) || null
            : [...users.values()].find(user => user._id === query._id) || null;
        }
      };
      if (name === 'sessions') return {
        async insertOne(session) { sessions.set(session._id, session); },
        async findOne(query) {
          const session = sessions.get(query._id);
          return session && session.expiresAt > query.expiresAt.$gt ? session : null;
        },
        async deleteOne(query) { sessions.delete(query._id); }
      };
      if (name === 'messages') return {};
      throw new Error('Unexpected collection: ' + name);
    }
  };
  const server = createServer(createHttpHandler(db, { secureCookies: false }));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const origin = { Origin: baseUrl };
  try {
    const health = await fetch(baseUrl + '/api/health');
    assert.equal(health.status, 200);
    assert.equal((await health.json()).status, 'ok');
    const homepage = await fetch(baseUrl + '/');
    assert.equal(homepage.status, 200);
    assert.match(homepage.headers.get('content-type'), /text\/html/);
    assert.equal((await fetch(baseUrl + '/.env.example')).status, 404);
    assert.equal((await fetch(baseUrl + '/server.js')).status, 404);

    const registration = await fetch(baseUrl + '/api/register', {
      method: 'POST',
      headers: { ...origin, 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'test_user', password: 'a-long-test-password' })
    });
    assert.equal(registration.status, 200);
    const cookie = registration.headers.get('set-cookie');
    assert.match(cookie, /HttpOnly/);

    const account = await fetch(baseUrl + '/api/me', { headers: { Cookie: cookie } });
    assert.deepEqual((await account.json()).user.username, 'test_user');

    const logout = await fetch(baseUrl + '/api/logout', {
      method: 'POST',
      headers: { ...origin, Cookie: cookie, 'Content-Type': 'application/json' },
      body: '{}'
    });
    assert.equal(logout.status, 200);
    const signedOut = await fetch(baseUrl + '/api/me', { headers: { Cookie: cookie } });
    assert.equal((await signedOut.json()).user, null);
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});
