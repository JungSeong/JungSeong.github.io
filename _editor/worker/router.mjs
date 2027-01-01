import { check, github, posts } from './github.mjs';
import { currentSession, login, logout, redirect } from './auth.mjs';

async function route(request, env, send) {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method;
  const cookies = Object.fromEntries((request.headers.get('Cookie') || '').split(/;\s*/).map(pair => pair.split('=')));
  if (path.startsWith('/assets/') && !path.startsWith('/assets/posts/')) return env.ASSETS.fetch(request);
  if (path === '/admin/' || path === '/admin') return env.ASSETS.fetch(request);
  if (path === '/auth/login' || path === '/auth/callback') {
    check(method === 'GET', 405);
    if (path === '/auth/login') {
      const session = currentSession(env, cookies);
      if (session && await session.read()) return redirect('/admin/editor/');
    }
    return login(url, cookies, env, send);
  }

  const editor = path === '/admin/editor/' || path === '/admin/editor';
  if (!editor && !path.startsWith('/api/')) {
    return redirect('https://jungseong.github.io' + path + url.search);
  }
  const session = currentSession(env, cookies);
  const token = session && await session.read();
  if (editor) return token ? env.ASSETS.fetch(request) : redirect('/admin/');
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
  const match = path.match(/^\/api\/posts(?:\/([^/]+))?$/);
  check(match && ['GET', 'POST', 'PUT', 'DELETE'].includes(method), 404, 'Not found');
  let name, body;
  try {
    name = match[1] && decodeURIComponent(match[1]);
    if (method !== 'GET') {
      check(Number(request.headers.get('Content-Length') || Infinity) <= 12 * 1024 * 1024, 413, 'Limit: 12 MiB per request');
      body = await request.json();
    }
  } catch (error) {
    if (error instanceof Response) throw error;
    check(false, 400);
  }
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
