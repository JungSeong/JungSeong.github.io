import { check, github } from './github.mjs';

const owner = 59960293;
const loginCookie = '__Host-blog-login';
const sessionCookie = '__Host-blog-session';
const random = () => crypto.randomUUID().replaceAll('-', '') + crypto.randomUUID().replaceAll('-', '');
const cookie = (name, value, seconds) => name + '=' + value + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=' + seconds;
export const redirect = location => new Response(null, { status: 303, headers: { Location: location } });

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
    const state = random(), verifier = random();
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
    const challenge = btoa(String.fromCharCode(...new Uint8Array(hash))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
    const params = new URLSearchParams({ client_id: env.GITHUB_CLIENT_ID, redirect_uri: callback,
      state, code_challenge: challenge, code_challenge_method: 'S256', allow_signup: 'false' });
    const response = redirect('https://github.com/login/oauth/authorize?' + params);
    response.headers.append('Set-Cookie', cookie(loginCookie, state + '.' + verifier, 600));
    return response;
  }
  const [state, verifier] = (cookies[loginCookie] || '').split('.');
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
  await env.SESSIONS.get(env.SESSIONS.idFromName(sid)).store(token.access_token, Date.now() + seconds * 1000);
  const response = redirect('/admin/editor/');
  response.headers.append('Set-Cookie', cookie(loginCookie, '', 0));
  response.headers.append('Set-Cookie', cookie(sessionCookie, sid, seconds));
  return response;
}
