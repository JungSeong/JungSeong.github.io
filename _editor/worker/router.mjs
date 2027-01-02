import { check, github, posts, validate } from './github.mjs';
import { archive, currentSession, login, logout, redirect, status, blogUrl } from './auth.mjs';
import { confirmation } from './confirmation.mjs';
import { publicStats } from './algorithm.mjs';

async function route(request, env, send) {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method;
  if (path === '/api/algorithm' && method === 'GET') return publicStats(env);
  const cookies = Object.fromEntries((request.headers.get('Cookie') || '').split(/;\s*/).map(pair => pair.split('=')));
  if (path.startsWith('/assets/') && !path.startsWith('/assets/posts/')) return env.ASSETS.fetch(request);
  if (path === '/favicon.ico' || path === '/admin/' || path === '/admin') return env.ASSETS.fetch(request);
  if (path === '/auth/status' && method === 'GET') return status(request, env);
  if (path === '/auth/archive' && method === 'POST') return archive(request, env);
  if (path === '/auth/login' || path === '/auth/callback') {
    check(method === 'GET', 405);
    return login(url, cookies, env, send);
  }

  const protectedPage = /^\/admin\/(editor|private)\/?$/.test(path);
  if (!protectedPage && path !== '/admin/confirm/' && !path.startsWith('/api/')) {
    return redirect('https://jungseong.github.io' + path + url.search);
  }
  const session = currentSession(env, cookies);
  const token = session && await session.read();
  if (protectedPage) return token ? env.ASSETS.fetch(request) : redirect('/admin/');
  if (path === '/admin/confirm/') {
    check(method === 'GET', 405);
    const back = blogUrl(url.searchParams.get('return_to'));
    if (!token) return redirect('/auth/login?return_to=' + encodeURIComponent(back.href));
    return confirmation(url, back, github(token, send), env);
  }
  check(token, 401, 'Sign in again at /admin/');
  if (method !== 'GET') {
    check(request.headers.get('Origin') === url.origin &&
      request.headers.get('Content-Type') === 'application/json', 403, 'Same-origin JSON required');
  }
  if (path === '/api/logout' && method === 'POST') return logout(session);

  const api = github(token, send);
  if (path === '/api/deployment' && method === 'GET') {
    const { commit, status } = await api('/pages/builds/latest');
    return Response.json({ commit, status });
  }
  const match = path.match(/^\/api\/(posts|private-posts|private-drafts|publish-private|make-private)(?:\/([^/]+))?$/);
  check(match && ['GET', 'POST', 'PUT', 'DELETE'].includes(method), 404, 'Not found');
  const isPrivate = match[1] !== 'posts';
  const draft = match[1] === 'private-drafts';
  let name, body;
  try {
    name = match[2] && decodeURIComponent(match[2]);
    if (method !== 'GET') {
      const limit = isPrivate ? 6 : 12;
      check(Number(request.headers.get('Content-Length') || Infinity) <= limit * 1024 * 1024, 413, 'Limit: ' + limit + ' MiB per request');
      body = await request.json();
    }
  } catch (error) {
    if (error instanceof Response) throw error;
    check(false, 400);
  }
  if (match[1] === 'make-private') {
    check(method === 'POST' && name && body?.confirmPrivate === true && body.note?.private === true);
    validate(body.note);
    return Response.json(await posts(api, 'DELETE', name, body, env.PRIVATE_POSTS.getByName('owner')));
  }
  if (match[1] === 'publish-private') {
    check(method === 'POST' && name && body?.confirmPublic === true && !body.note?.private);
    const { remote, privateDraft } = body;
    check(remote || privateDraft);
    const originals = [];
    for (const [store, ref] of [['owner', remote], ['drafts', privateDraft]]) {
      if (!ref) continue;
      check(/^[a-f0-9-]{36}$/.test(ref.id) && typeof ref.version === 'string');
      const storage = env.PRIVATE_POSTS.getByName(store);
      const saved = await storage.run('GET', ref.id);
      check(saved && saved.version === ref.version, 409, 'Private content changed. Reopen it before publishing.');
      if (store === 'drafts') check(saved.note.remote?.id === remote?.id, 409, 'Draft belongs to a different post.');
      originals.push({ storage, ref });
    }
    const result = await posts(api, 'POST', name, { note: body.note });
    // A GitHub commit cannot be rolled back by a failed private-store cleanup.
    for (const { storage, ref } of originals) {
      try {
        if (!await storage.run('DELETE', ref.id, { version: ref.version })) result.cleanupPending = true;
      } catch {
        result.cleanupPending = true;
      }
    }
    return Response.json(result);
  }
  if (isPrivate) {
    if (name) check(/^[a-f0-9-]{36}$/.test(name), 400, 'Invalid private post ID');
    if (method !== 'GET') {
      check(method === 'POST' ? !name : name && typeof body?.version === 'string');
      if (method !== 'DELETE') {
        check(body?.note?.private === true);
        validate(body.note, draft);
      }
    }
    const result = await env.PRIVATE_POSTS.getByName(draft ? 'drafts' : 'owner').run(method, name, body);
    if (method === 'GET') check(result, 404, 'Private post not found');
    check(result, 409, 'Private post changed or deleted. Reopen it before saving.');
    return Response.json(result);
  }
  check(!body?.private && !body?.note?.private, 400, 'Private posts cannot be published to GitHub');
  return Response.json(await posts(api, method, name, body));
}

export async function handle(request, env, send = fetch) {
  let result;
  try {
    result = await route(request, env, send);
  } catch (error) {
    result = error instanceof Response ? error : Response.json({ error: 'Admin service unavailable' }, { status: 502 });
  }
  const response = new Response(result.body, result);
  response.headers.set('Cache-Control', 'private, no-store');
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Referrer-Policy', 'no-referrer');
  response.headers.set('Content-Security-Policy', "frame-ancestors 'none'; base-uri 'none'; object-src 'none'; connect-src 'self'; form-action 'self'");
  return response;
}
