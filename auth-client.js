async function request(path, body) {
  const response = await fetch(path, {
    method: body === undefined ? 'GET' : 'POST',
    credentials: 'same-origin',
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error('The server returned an invalid response.');
  }
  if (!response.ok) throw new Error(data.error || 'The request could not be completed.');
  return data;
}

export async function currentUser() {
  return (await request('/api/me')).user;
}

export async function signIn(username, password) {
  return (await request('/api/login', { username, password })).user;
}

export async function register(username, password) {
  return (await request('/api/register', { username, password })).user;
}

export async function signOut() {
  await request('/api/logout', {});
}
