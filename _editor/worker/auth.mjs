import { check, github } from './github.mjs';

const owner = 59960293;
const loginCookie = '__Host-blog-login';
const sessionCookie = '__Host-blog-session';
const blogs = new Set(['https://jungseong.github.io', 'http://localhost:4000', 'http://127.0.0.1:4000']);
const random = () => crypto.randomUUID().replaceAll('-', '') + crypto.randomUUID().replaceAll('-', '');
const cookie = (name, value, seconds) => name + '=' + value + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=' + seconds;
export const redirect = location => new Response(null, { status: 303, headers: { Location: location } });

export function blogUrl(value) {
  check(URL.canParse(value), 400, 'Invalid return address');
  const url = new URL(value);
  check(blogs.has(url.origin) && !url.username && !url.password && url.href.length <= 2048, 400, 'Invalid return address');
  return url;
}

// The object ID can only be used to check expiry. It is not the session cookie.
async function destination(back, session) {
  if (!back) return '/admin/editor/';
  const url = blogUrl(back);
  const marker = new URLSearchParams({ 'blog-login': session.id.toString(), anchor: url.hash.slice(1) });
  if (/^\/(posts|tech|hobby|study|retrospective)\/(index\.html)?$/.test(url.pathname)) {
    marker.set('blog-archive', await session.archiveKey(url.origin, true));
  }
  url.hash = marker;
  return url.href;
}

// A separate, origin-bound grant only permits reading cards in a single section.
export async function archive(request, env) {
  const origin = request.headers.get('Origin');
  check(blogs.has(origin), 403);
  check(Number(request.headers.get('Content-Length') || Infinity) < 512, 400);
  const { ref, grant, section } = await request.json().catch(() => null) || {};
  check(['posts', 'tech', 'hobby'].includes(section));
  check(/^[a-f0-9]{64}$/.test(ref) && typeof grant === 'string' && grant, 401);
  let session;
  try {
    session = env.SESSIONS.get(env.SESSIONS.idFromString(ref));
  } catch {
    check(false, 401);
  }
  const headers = { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' };
  if (await session.archiveKey(origin) !== grant) return new Response(null, { status: 401, headers });
  const cards = await env.PRIVATE_POSTS.getByName('owner').run('LIST', section);
  return Response.json(cards, { headers });
}

export async function status(request, env) {
  const origin = request.headers.get('Origin');
  check(blogs.has(origin), 403);
  const ref = new URL(request.url).searchParams.get('ref');
  let expires = 0;
  try {
    if (/^[a-f0-9]{64}$/.test(ref)) expires = await env.SESSIONS.get(env.SESSIONS.idFromString(ref)).expiresAt();
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
  }
  return Response.json({ expires }, { headers: { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } });
}

export function currentSession(env, cookies) {
  const sid = cookies[sessionCookie];
  return /^[0-9a-f]{64}$/.test(sid) && env.SESSIONS.get(env.SESSIONS.idFromName(sid));
}

export async function logout(session) {
  await session.clear();
  return new Response(null, { status: 204, headers: { 'Set-Cookie': cookie(sessionCookie, '', 0) } });
}

export async function login(url, cookies, env, send) {
  const callback = url.origin + '/auth/callback';
  check(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET, 503, 'GitHub App is not configured');
  if (url.pathname === '/auth/login') {
    const back = url.searchParams.get('return_to');
    if (back) blogUrl(back);
    const session = currentSession(env, cookies);
    const resume = url.searchParams.get('resume');
    const active = session && await session.read();
    if (resume && (!active || session.id.toString() !== resume)) {
      const target = blogUrl(back);
      target.hash = new URLSearchParams({ 'blog-logout': '1', anchor: target.hash.slice(1) });
      return redirect(target.href);
    }
    if (active) return redirect(await destination(back, session));
    const state = random(), verifier = random();
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
    const challenge = btoa(String.fromCharCode(...new Uint8Array(hash))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
    const params = new URLSearchParams({ client_id: env.GITHUB_CLIENT_ID, redirect_uri: callback,
      state, code_challenge: challenge, code_challenge_method: 'S256', allow_signup: 'false' });
    const response = redirect('https://github.com/login/oauth/authorize?' + params);
    response.headers.append('Set-Cookie', cookie(loginCookie, state + '.' + verifier + '|' + encodeURIComponent(back || ''), 600));
    return response;
  }
  const [challenge, back = ''] = (cookies[loginCookie] || '').split('|');
  const [state, verifier] = challenge.split('.');
  const code = url.searchParams.get('code');
  check(code && state && verifier && state === url.searchParams.get('state'), 403, 'Login expired. Start again at /admin/');
  const exchange = await send('https://github.com/login/oauth/access_token', {
    method: 'POST', redirect: 'error', headers: { Accept: 'application/json' },
    body: new URLSearchParams({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET,
      redirect_uri: callback, code, code_verifier: verifier })
  });
  const token = await exchange.json();
  check(exchange.ok && token.access_token, 401, 'GitHub login failed');
  const user = await github(token.access_token, send)('/user');
  check(user.id === owner, 403, 'Only the blog owner can sign in');
  const sid = random();
  const seconds = Math.min(token.expires_in || 3600, 3600);
  const session = env.SESSIONS.get(env.SESSIONS.idFromName(sid));
  await session.store(token.access_token, Date.now() + seconds * 1000);
  const response = redirect(await destination(decodeURIComponent(back), session));
  response.headers.append('Set-Cookie', cookie(loginCookie, '', 0));
  response.headers.append('Set-Cookie', cookie(sessionCookie, sid, seconds));
  return response;
}
