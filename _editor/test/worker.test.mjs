import assert from 'node:assert/strict';
import test from 'node:test';
import { handle } from '../worker/router.mjs';
import { DatabaseSync } from 'node:sqlite';
import { privatePosts, schema } from '../worker/private.mjs';

const origin = 'https://admin.example';
const filename = '2026-12-31-로봇.md';
const path = '/api/posts/' + encodeURIComponent(filename);
const note = { section: 'tech', title: '로봇 Test', period: '2026', tags: ['C++'], source: '## Body' };
const post = { mode: '100644', type: 'blob', path: filename, sha: 'old' };
const content = '---\nlayout: post\ntitle: test\ntitle_ko: 기존 제목\ncustom: keep\nselected: true\n---\n\nExisting';
const ok = value => Response.json(value);

function fixture(files = [post]) {
  const sessions = new Map(), calls = [];
  const env = {
    GITHUB_CLIENT_ID: 'test', GITHUB_CLIENT_SECRET: 'fixture',
    SESSIONS: { idFromName: id => [...id].reverse().join(''), idFromString: id => id, get: id => ({
      id,
      async store(token, expires) { sessions.set(id, { token, expires }); },
      async read() { return sessions.get(id)?.token; },
      async expiresAt() { return sessions.get(id)?.expires || 0; },
      async archiveKey(origin, create) {
        const session = sessions.get(id);
        if (!session || session.expires <= Date.now()) return null;
        if (create) session[origin] ||= crypto.randomUUID();
        return session[origin];
      },
      async clear() { sessions.delete(id); }
    }) },
    ASSETS: { fetch: () => new Response('editor') }
  };
  const config = { user: 59960293, conflict: false };
  async function send(url, options) {
    if (url === 'https://github.com/login/oauth/access_token') {
      const verifier = options.body.get('code_verifier');
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
      assert.equal(Buffer.from(digest).toString('base64url'), config.challenge);
      return ok({ access_token: 'session-token' });
    }
    assert.equal(options.headers.Authorization, 'Bearer session-token');
    if (url === 'https://api.github.com/user') return ok({ id: config.user });
    const prefix = 'https://api.github.com/repos/JungSeong/JungSeong.github.io';
    assert(url.startsWith(prefix));
    const endpoint = url.slice(prefix.length);
    const data = options.body && JSON.parse(options.body);
    calls.push({ endpoint, method: options.method, data });
    if (endpoint.startsWith('/contents/_posts/')) return ok({ type: 'file', sha: 'old', encoding: 'base64', content: Buffer.from(config.content || content).toString('base64') });
    if (endpoint.startsWith('/contents/assets/posts/')) return ok({ type: 'file', size: config.imageSize || 8, encoding: 'base64', content: 'iVBORw0KGgo=' });
    switch (endpoint) {
      case '/git/ref/heads/master': return ok({ object: { sha: 'head' } });
      case '/git/commits/head': return ok({ tree: { sha: 'root' } });
      case '/git/trees/root': return ok({ tree: files ? [{ type: 'tree', path: '_posts', sha: 'folder' }] : [] });
      case '/git/trees/folder': return ok({ tree: files });
      case '/git/blobs': return ok({ sha: 'blob' });
      case '/git/trees': return ok({ sha: 'tree' });
      case '/git/commits': return ok({ sha: 'new' });
      case '/git/refs/heads/master': return config.conflict ? new Response(null, { status: 422 }) : ok({});
      case '/pages/builds/latest': return ok({ commit: 'new', status: 'built' });
      default: throw new Error(endpoint);
    }
  }
  let cookie = '';
  const request = (route, method = 'GET', data, from = origin) => {
    const body = data && JSON.stringify(data);
    const headers = { Cookie: cookie, Origin: from, 'Content-Type': 'application/json' };
    if (body) headers['Content-Length'] = String(Buffer.byteLength(body));
    return handle(new Request(origin + route, { method, body, headers }), env, send);
  };
  async function login(forge = false, search = '') {
    const start = await request('/auth/login' + search);
    const query = new URL(start.headers.get('location')).searchParams;
    config.challenge = query.get('code_challenge');
    assert.equal(query.get('code_challenge_method'), 'S256');
    cookie = start.headers.get('set-cookie').split(';')[0];
    const state = forge ? 'invalid' : query.get('state');
    const callback = await request('/auth/callback?code=code&state=' + state);
    if (callback.status === 303) {
      const session = callback.headers.getSetCookie().find(c => c.startsWith('__Host-blog-session'));
      assert.match(session, /HttpOnly; Secure; SameSite=Lax/);
      assert(!session.includes('session-token'));
      cookie = session.split(';')[0];
    }
    return callback;
  }
  return { calls, request, login, config, sessions, env };
}

test('blog sign-in returns to the same page with a read-only status reference', async () => {
  const f = fixture();
  const blog = 'https://jungseong.github.io';
  const back = '?return_to=' + encodeURIComponent(blog + '/posts/?q=a.b#part-2');
  const response = await f.login(false, back);
  const location = response.headers.get('location');
  const url = new URL(location);
  const marker = new URLSearchParams(url.hash.slice(1));
  const ref = marker.get('blog-login');
  assert.equal(url.origin + url.pathname + url.search, blog + '/posts/?q=a.b');
  assert.equal(marker.get('anchor'), 'part-2');
  assert.equal((await f.request('/auth/login' + back)).headers.get('location'), location);
  const probe = '/auth/status?ref=' + ref;
  const status = await f.request(probe, 'GET', undefined, blog);
  assert.equal(status.headers.get('access-control-allow-origin'), blog);
  const info = await status.json();
  assert.deepEqual(Object.keys(info), ['expires']);
  assert(info.expires > Date.now());
  assert.equal((await f.request(probe, 'GET', undefined, 'https://other.example')).status, 403);
  const forged = new Request(origin + path, { headers: { Cookie: '__Host-blog-session=' + ref } });
  assert.equal((await handle(forged, f.env)).status, 401);
  await f.request('/api/logout', 'POST', {});
  assert.equal((await (await f.request(probe, 'GET', undefined, blog)).json()).expires, 0);
});

test('rejects external returns and only previews a deletion on GET', async () => {
  const f = fixture();
  for (const url of ['https://jungseong.github.io.example/', 'javascript:alert(1)', '//example.org/', 'https://test@jungseong.github.io/']) {
    assert.equal((await f.request('/auth/login?return_to=' + encodeURIComponent(url))).status, 400);
  }
  const confirm = '/admin/confirm/?return_to=http://localhost:4000/tech/&post=' + encodeURIComponent(filename);
  assert.equal((await f.request(confirm)).status, 303);
  await f.login();
  const page = await f.request(confirm);
  assert.equal(page.status, 200);
  const html = await page.text();
  assert(html.includes('data-sha="old"') && html.includes(filename));
  assert(f.calls.every(call => call.method === 'GET'));
  assert.equal((await f.request(confirm, 'POST', {})).status, 405);
});

function privateFixture(t) {
  const f = fixture();
  const stores = new Map();
  f.env.PRIVATE_POSTS = { getByName(name) {
    if (!stores.has(name)) stores.set(name, privateStore(t));
    return stores.get(name);
  } };
  return f;
}

function privateStore(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  db.exec(schema);
  const sql = { exec(query, ...params) {
    const rows = db.prepare(query).all(...params);
    return { toArray: () => rows.map(row => ({ ...row })) };
  } };
  return { run: (...args) => privatePosts(sql, ...args) };
}

test('archive grants only reveal selected metadata for this session and origin', async t => {
  const f = privateFixture(t);
  const blog = 'https://jungseong.github.io';
  const back = '?return_to=' + encodeURIComponent(blog + '/tech/');
  const response = await f.login(false, back);
  const marker = new URLSearchParams(new URL(response.headers.get('location')).hash.slice(1));
  const ref = marker.get('blog-login');
  const grant = marker.get('blog-archive');
  const data = { ref, grant, section: 'tech' };
  const read = (body = data, from = blog) => f.request('/auth/archive', 'POST', body, from);
  const saved = { note: { ...note, private: true, images: {} } };
  const { id, version } = await (await f.request('/api/private-posts', 'POST', saved)).json();
  await f.request('/api/private-drafts', 'POST', saved);
  assert.equal((await read({ ...data, grant: ref })).status, 401);
  assert.equal((await read({ ...data, grant: undefined })).status, 401);
  assert.equal((await read(data, 'https://example.com')).status, 403);
  assert.equal((await read(data, 'http://localhost:4000')).status, 401);
  assert.equal((await read({ ...data, section: 'drafts' })).status, 400);
  assert.deepEqual(await (await read({ ...data, section: 'posts' })).json(), []);
  const result = await read();
  assert.equal(result.headers.get('Cache-Control'), 'private, no-store');
  assert.equal(result.headers.get('Access-Control-Allow-Origin'), blog);
  const cards = await result.json();
  assert.deepEqual(cards, [{ id, updated: cards[0].updated, title: note.title, period: note.period, tags: note.tags, selected: false }]);
  const confirm = '/admin/confirm/' + back + '&private=' + id;
  const page = await (await f.request(confirm)).text();
  assert(page.includes(note.title) && page.includes(version) && page.includes('/api/private-posts/'));
  assert.equal((await f.request('/api/private-posts/' + id)).status, 200);
  assert.equal(f.calls.length, 0);
  await f.request('/api/logout', 'POST', {});
  assert.equal((await read()).status, 401);
  assert.equal((await f.request(confirm)).status, 303);
  const resume = await f.request('/auth/login' + back + '&resume=' + ref);
  assert(resume.headers.get('location').includes('blog-logout'));
});

test('private drafts can be incomplete and never overwrite saved posts', async t => {
  const f = privateFixture(t);
  const drafts = '/api/private-drafts';
  const posts = '/api/private-posts';
  const reader = '/admin/private/?section=posts';
  assert.equal((await f.request(reader)).headers.get('location'), '/admin/');
  assert.equal((await f.request(drafts)).status, 401);
  await f.login();
  assert.equal(await (await f.request(reader)).text(), 'editor');
  const data = { note: { ...note, private: true } };
  const original = await (await f.request(posts, 'POST', data)).json();
  const partial = { note: { ...data.note, source: '', remote: original } };
  assert.equal((await f.request(posts, 'POST', partial)).status, 400);
  const { id, version } = await (await f.request(drafts, 'POST', partial)).json();
  const url = drafts + '/' + id;
  assert.deepEqual((await (await f.request(url)).json()).note, partial.note);
  const change = { version, note: { ...data.note, title: '' } };
  const saved = await (await f.request(url, 'PUT', change)).json();
  assert.equal((await f.request(url, 'PUT', change)).status, 409);
  assert.deepEqual((await (await f.request(posts + '/' + original.id)).json()).note, data.note);
  assert.equal((await f.request(posts + '/' + id)).status, 404);
  assert.equal((await f.request(url, 'DELETE', saved)).status, 200);
  assert.deepEqual(await (await f.request(drafts)).json(), []);
  await f.request('/api/logout', 'POST', {});
  assert.equal((await f.request(drafts, 'POST', partial)).status, 401);
  assert.equal(f.calls.length, 0);
});

test('private posts require an owner session, survive logout and never reach GitHub', async t => {
  const f = privateFixture(t);
  const list = '/api/private-posts';
  const data = { note: { ...note, private: true, images: { 'image-12345678': 'data:image/png;base64,AAAA' } } };
  assert.equal((await f.request(list)).status, 401);
  f.config.user = 1;
  assert.equal((await f.login()).status, 403);
  assert.equal((await f.request(list, 'POST', data)).status, 401);
  f.config.user = 59960293;
  await f.login();
  assert.equal((await f.request(path, 'POST', data)).status, 400);
  assert.equal((await f.request(list, 'POST', data, 'https://other.example')).status, 403);
  const { id, version } = await (await f.request(list, 'POST', data)).json();
  const url = list + '/' + id;
  const [summary] = await (await f.request(list)).json();
  assert.ok(Number.isInteger(summary.updated));
  assert.deepEqual(summary, { id, title: note.title, section: note.section, updated: summary.updated });
  await f.request('/api/logout', 'POST', {});
  for (const method of ['GET', 'PUT', 'DELETE']) assert.equal((await f.request(url, method)).status, 401);
  await f.login();
  const read = await f.request(url);
  assert.equal(read.headers.get('Cache-Control'), 'private, no-store');
  assert.deepEqual((await read.json()).note, data.note);
  const edit = { version, note: { ...data.note, title: 'Changed' } };
  const updated = await (await f.request(url, 'PUT', edit)).json();
  assert.notEqual(updated.version, version);
  assert.equal((await f.request(url, 'PUT', edit)).status, 409);
  assert.equal((await f.request(url, 'DELETE', { version })).status, 409);
  assert.equal((await f.request(url, 'DELETE', updated)).status, 200);
  assert.equal((await f.request(url)).status, 404);
  assert.deepEqual(await (await f.request(list)).json(), []);
  assert.equal(f.calls.length, 0);
});

const releasePath = '/api/publish-private/2027-01-02-public.md';
const hidePath = '/api/make-private/' + encodeURIComponent(filename);
const hideBody = { confirmPrivate: true, sha: 'old', note: { ...note, section: 'posts', private: true, selected: true, images: {} } };

test('making a post private requires confirmation, owner, origin and a matching revision', async t => {
  const f = privateFixture(t);
  assert.equal((await f.request(hidePath, 'POST', hideBody)).status, 401);
  await f.login();
  assert.equal((await f.request(hidePath, 'POST', hideBody, 'https://other.example')).status, 403);
  for (const [change, code] of [[{ confirmPrivate: false }, 400], [{ note }, 400], [{ sha: 'stale' }, 409]]) {
    assert.equal((await f.request(hidePath, 'POST', { ...hideBody, ...change })).status, code);
  }
  assert.deepEqual(await (await f.request('/api/private-posts')).json(), []);
  assert(!f.calls.some(c => c.method !== 'GET'));
});

test('private conversion saves edits and owned images before taking down the public post', async t => {
  const f = privateFixture(t);
  await f.login();
  const image = 'assets/posts/2026-12-31-로봇/928cc091-1025-4bde-a12f-a780f84ddaf1.png';
  const markdown = '![](/' + image + ')';
  f.config.content = content + markdown;
  const source = 'Private edits ' + markdown + markdown + '![](/assets/posts/other/shared.png)';
  const response = await f.request(hidePath, 'POST', { ...hideBody, note: { ...hideBody.note, source } });
  assert.equal(response.status, 200);
  const { remote, commit } = await response.json();
  assert.equal(commit, 'new');
  const { note: saved } = await (await f.request('/api/private-posts/' + remote.id)).json();
  assert.equal(saved.selected, true);
  assert.equal(saved.private, true);
  assert.equal(saved.originalName, filename);
  assert.deepEqual(Object.values(saved.images), ['data:image/png;base64,iVBORw0KGgo=']);
  assert.match(saved.source, /^Private edits !\[\]\(image-[a-f0-9]{8}\)/);
  assert(saved.source.endsWith('![](/assets/posts/other/shared.png)'));
  assert(!JSON.stringify(f.calls).includes('Private edits'));
  const tree = f.calls.find(c => c.endpoint === '/git/trees').data.tree;
  assert.deepEqual(tree.map(entry => entry.path).sort(), ['_posts/' + filename, image]);
  assert(tree.every(entry => entry.sha === null));
});

test('oversized public attachments abort the conversion before either store changes', async t => {
  const f = privateFixture(t);
  await f.login();
  const source = '![](/assets/posts/2026-12-31-로봇/928cc091-1025-4bde-a12f-a780f84ddaf1.png)';
  f.config.content = content + source;
  f.config.imageSize = 5_000_000;
  const result = await f.request(hidePath, 'POST', { ...hideBody, note: { ...hideBody.note, source } });
  assert.equal(result.status, 413);
  assert.deepEqual(await (await f.request('/api/private-posts')).json(), []);
  assert(!f.calls.some(c => c.method !== 'GET'));
});

test('storage failure keeps the public post and GitHub conflict preserves the private copy', async t => {
  const f = privateFixture(t);
  await f.login();
  const storage = f.env.PRIVATE_POSTS.getByName('owner');
  const run = storage.run;
  storage.run = () => { throw new Error('storage unavailable'); };
  assert.equal((await f.request(hidePath, 'POST', hideBody)).status, 502);
  assert(!f.calls.some(c => c.method !== 'GET'));
  storage.run = run;
  f.config.conflict = true;
  const result = await f.request(hidePath, 'POST', hideBody);
  assert.equal(result.status, 409);
  assert.match((await result.json()).error, /private copy/i);
  assert.equal((await (await f.request('/api/private-posts')).json()).length, 1);
});

test('publishing a selected private post requires confirmation and current versions, then moves referenced images', async t => {
  const f = privateFixture(t);
  assert.equal((await f.request(releasePath, 'POST', {})).status, 401);
  await f.login();
  const saved = { ...note, section: 'posts', selected: true, private: true };
  const remote = await (await f.request('/api/private-posts', 'POST', { note: saved })).json();
  const privateDraft = await (await f.request('/api/private-drafts', 'POST', { note: { ...saved, remote } })).json();
  const original = '/api/private-posts/' + remote.id;
  const draft = '/api/private-drafts/' + privateDraft.id;
  const cards = await f.env.PRIVATE_POSTS.getByName('owner').run('LIST', 'posts');
  assert.equal(cards[0].selected, true);
  assert.equal(cards[0].source, undefined);
  const body = { remote, privateDraft, confirmPublic: true, note: {
    ...note, section: 'posts', selected: true, source: '![photo](image-deadbeef)',
    images: { 'image-deadbeef': 'data:image/png;base64,iVBORw0KGgo=', 'image-00000000': 'unused' }
  } };
  for (const [change, status] of [[{ confirmPublic: false }, 400], [{ note: saved }, 400],
    [{ remote: { ...remote, version: 'stale' } }, 409], [{ privateDraft: { ...privateDraft, version: 'stale' } }, 409]]) {
    assert.equal((await f.request(releasePath, 'POST', { ...body, ...change })).status, status);
  }
  assert.equal(f.calls.length, 0);
  f.config.conflict = true;
  assert.equal((await f.request(releasePath, 'POST', body)).status, 409);
  for (const url of [original, draft]) assert.equal((await f.request(url)).status, 200);
  f.config.conflict = false;
  const response = await f.request(releasePath, 'POST', body);
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.match(result.post.content, /selected: true/);
  assert.match(result.post.content, /assets\/posts\/2027-01-02-public\//);
  assert.doesNotMatch(result.post.content, /private|version|base64|unused/);
  assert.equal(f.calls.find(c => c.endpoint === '/git/trees').data.tree.length, 2);
  for (const url of [original, draft]) assert.equal((await f.request(url)).status, 404);
  assert.equal((await f.request(releasePath, 'POST', body)).status, 409);
});

test('a private draft without a saved post can become a public post', async t => {
  const f = privateFixture(t);
  await f.login();
  const privateDraft = await (await f.request('/api/private-drafts', 'POST', { note: { ...note, private: true } })).json();
  const result = await f.request(releasePath, 'POST', { note, privateDraft, confirmPublic: true });
  assert.equal(result.status, 200);
  assert.equal((await f.request('/api/private-drafts/' + privateDraft.id)).status, 404);
});

test('a cleanup conflict after publication reports the remaining copy without retrying GitHub', async t => {
  const f = privateFixture(t);
  await f.login();
  const remote = await (await f.request('/api/private-posts', 'POST', { note: { ...note, private: true } })).json();
  const storage = f.env.PRIVATE_POSTS.getByName('owner');
  const run = storage.run.bind(storage);
  storage.run = (method, ...args) => method === 'DELETE' ? null : run(method, ...args);
  const response = await f.request(releasePath, 'POST', { note, remote, confirmPublic: true });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).cleanupPending, true);
  assert.equal(f.calls.filter(call => call.method === 'PATCH').length, 1);
  assert.equal((await f.request('/api/private-posts/' + remote.id)).status, 200);
});

test('anonymous users cannot access private editor or API', async () => {
  const f = fixture();
  assert.equal((await f.request('/admin/editor/')).headers.get('location'), '/admin/');
  for (const method of ['GET', 'POST', 'PUT', 'DELETE']) assert.equal((await f.request(path, method)).status, 401);
  assert.equal(f.calls.length, 0);
});
test('OAuth rejects invalid state and non-owner IDs', async () => {
  const f = fixture();
  assert.equal((await f.login(true)).status, 403);
  f.config.user = 1;
  assert.equal((await f.login()).status, 403);
  assert.equal(f.sessions.size, 0);
});
test('login, list, read, CSRF rejection, deployment and logout', async () => {
  const f = fixture();
  assert.equal((await f.login()).status, 303);
  assert.equal((await f.request('/auth/login')).headers.get('location'), '/admin/editor/');
  assert.equal(await (await f.request('/admin/editor/')).text(), 'editor');
  assert.deepEqual(await (await f.request('/api/posts')).json(), [{ name: filename, sha: 'old' }]);
  assert.equal((await (await f.request(path)).json()).content, content);
  assert.equal((await f.request(path, 'DELETE', { sha: 'old' }, 'https://other.example')).status, 403);
  assert.equal((await (await f.request('/api/deployment')).json()).status, 'built');
  assert.equal((await f.request('/api/logout', 'POST', {})).status, 204);
  assert.equal((await f.request(path)).status, 401);
});
test('first post and image share one fast-forward commit', async () => {
  const f = fixture(null);
  await f.login();
  const data = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  const result = await f.request(path, 'POST', { note: { ...note, source: '![test](image-deadbeef)', images: { 'image-deadbeef': data } } });
  assert.equal(result.status, 200);
  const json = await result.json();
  assert(json.post.content.includes('assets/posts/2026-12-31-로봇/'));
  assert(json.post.content.includes('title: 로봇 Test'));
  assert(!json.post.content.includes('title_ko:'));
  assert(!json.post.content.includes('base64'));
  const tree = f.calls.find(c => c.endpoint === '/git/trees').data;
  assert.equal(tree.base_tree, 'root');
  assert.equal(tree.tree.length, 2);
  assert.equal(tree.tree[1].path, '_posts/' + filename);
  assert.equal(f.calls.filter(c => c.endpoint === '/git/commits').length, 1);
  assert.deepEqual(f.calls.at(-1).data, { sha: 'new', force: false });
});
test('public Posts can remove SELECTED without changing regular tags', async () => {
  const f = fixture();
  await f.login();
  const edit = selected => f.request(path, 'PUT', { sha: 'old', note: { ...note, section: 'posts', selected } });
  assert.equal((await edit('false')).status, 400);
  const result = await (await edit(false)).json();
  assert.doesNotMatch(result.post.content, /selected:/);
  assert.match(result.post.content, /C\+\+/);
  assert.match(result.post.content, /custom: keep/);
});
test('edit preserves trusted metadata and ignores client-supplied paths', async () => {
  const f = fixture();
  await f.login();
  const result = await f.request(path, 'PUT', { sha: 'old', note: { ...note, extra: { permalink: '/admin/' } } });
  const json = await result.json();
  assert(json.post.content.includes('custom: keep'));
  assert(json.post.content.includes('title_ko: 기존 제목'));
  assert(!json.post.content.includes('permalink'));
  assert.equal(json.post.sha, 'blob');
});
test('delete removes only the named post', async () => {
  const f = fixture();
  await f.login();
  assert.equal((await f.request(path, 'DELETE', { sha: 'old' })).status, 200);
  const tree = f.calls.find(c => c.endpoint === '/git/trees').data.tree;
  assert.deepEqual(tree, [{ path: '_posts/' + filename, mode: '100644', type: 'blob', sha: null }]);
});
test('duplicates, stale versions, invalid paths and images do not write', async () => {
  const f = fixture();
  await f.login();
  assert.equal((await f.request(path, 'POST', { note })).status, 409);
  for (const method of ['PUT', 'DELETE']) assert.equal((await f.request(path, method, { sha: 'stale', note })).status, 409);
  assert.equal((await f.request('/api/posts/..%2F_config.yml', 'DELETE', {})).status, 400);
  assert.equal((await f.request(path, 'PUT', { sha: 'old', note: { ...note, source: '![x](image-deadbeef)' } })).status, 400);
  assert(f.calls.every(c => c.method === 'GET'));
});
test('a concurrent commit never triggers a forced update', async () => {
  const f = fixture();
  await f.login();
  f.config.conflict = true;
  assert.equal((await f.request(path, 'PUT', { sha: 'old', note })).status, 409);
  assert.equal(f.calls.at(-1).data.force, false);
});
