import { parse } from 'yaml';
import { check, posts } from './github.mjs';

const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

// Keep the destructive request on the Worker origin with its HttpOnly cookie.
export async function confirmation(url, back, api, env) {
  const query = url.searchParams;
  const ko = query.get('lang') === 'ko';
  const t = (en, kr) => ko ? kr : en;
  const privateId = query.get('private');
  const name = privateId || query.get('post');
  check(name || query.get('action') === 'logout');
  const heading = name ? t('Delete post?', '글을 삭제할까요?') : t('Sign out?', '로그아웃할까요?');
  let title, sha;
  if (privateId) {
    check(/^[a-f0-9-]{36}$/.test(privateId));
    const post = await env.PRIVATE_POSTS.getByName('owner').run('GET', privateId);
    check(post, 404, 'Private post not found');
    title = post.note.title;
    sha = post.version;
  } else if (name) {
    const file = await posts(api, 'GET', name);
    sha = file.sha;
    const front = file.content.replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---(?:\n|$)/);
    const meta = front && parse(front[1]);
    title = (ko && meta?.title_ko) || meta?.title || name;
  }
  const next = new URL(back);
  const section = query.get('section');
  if (name && ['posts', 'tech', 'hobby'].includes(section)) {
    next.pathname = '/' + section + '/';
    next.search = next.hash = '';
  }
  next.hash = new URLSearchParams({ [name ? 'blog-deleted' : 'blog-logout']: name || '1', anchor: next.hash.slice(1) });
  const label = name ? t('Delete', '삭제') : t('Sign Out', '로그아웃');
  return new Response(`<!doctype html>
<html lang="${ko ? 'ko' : 'en'}" data-theme="${query.get('theme') === 'light' ? 'light' : 'dark'}">
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${heading} · JungSeong</title>
<link rel="icon" type="image/png" sizes="192x192" href="/assets/tokyo/teto-192.png">
<link rel="stylesheet" href="/assets/css/tokyo.css">
<link rel="stylesheet" href="/assets/css/tokyo-pages.css">
<link rel="stylesheet" href="/assets/css/editor.css">
<main class="admin-login page-content">
  <h1>${heading}</h1>
  ${privateId ? `<strong>${escape(title)}</strong>
  <p>${t('This deletes the private post and its images.', '비밀글과 첨부 이미지를 삭제합니다.')}</p>` : name ? `<strong>${escape(title)}</strong><p>${escape(name)}</p>
  <p>${t('This removes the public post from GitHub. Images and Git history remain.', 'GitHub에서 공개 글을 삭제합니다. 첨부 이미지와 Git 기록은 유지됩니다.')}</p>` : ''}
  <p role="status"></p>
  <div class="draft-actions">
    <a href="${escape(back.href)}">${t('Cancel', '취소')}</a>
    <button class="account-action" data-name="${escape(name || '')}" data-sha="${escape(sha || '')}" data-next="${escape(next.href)}">${label}</button>
  </div>
</main>
<script>
const button = document.querySelector('button');
button.onclick = async () => {
  button.disabled = true;
  const { name, sha, next } = button.dataset;
  const message = document.querySelector('[role=status]');
  message.textContent = '${t('Working…', '처리 중…')}';
  try {
    const response = await fetch(name ? '${privateId ? '/api/private-posts/' : '/api/posts/'}' + encodeURIComponent(name) : '/api/logout', {
      method: name ? 'DELETE' : 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(${privateId ? '{ version: sha }' : '{ sha }'}), redirect: 'error'
    });
    if (response.ok) {
      if (name) await response.json();
      return location.replace(next);
    }
    message.textContent = response.status === 409
      ? '${t('The post changed. Reopen it before deleting.', '글이 변경되었습니다. 다시 열어 확인해 주세요.')}'
      : (await response.json()).error;
  } catch {
    message.textContent = '${t('Check your connection and try again.', '연결을 확인하고 다시 시도해 주세요.')}';
  }
  button.disabled = false;
};
</script></html>`, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
