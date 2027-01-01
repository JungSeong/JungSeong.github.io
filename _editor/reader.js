import { render } from './markdown';

const field = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const sections = { posts: 'Posts', tech: 'Tech', hobby: 'Hobby' };
const status = field('reader-status');
const back = field('back-to-posts');
const ko = () => document.documentElement.lang === 'ko';

function showPost(id, note) {
  field('reader-section').textContent = '🔒 ' + sections[note.section];
  const title = field('reader-title');
  title.removeAttribute('data-i18n');
  title.textContent = note.title;
  back.href = '/admin/private/?section=' + note.section;
  back.dataset.en = '← Private posts';
  back.dataset.ko = '← 비밀글 목록';
  back.textContent = ko() ? back.dataset.ko : back.dataset.en;
  field('edit-private').href = '/admin/editor/?private=' + encodeURIComponent(id);
  field('edit-private').hidden = false;
  const content = field('reader-content');
  const period = content.querySelector('.post-period');
  if (note.period) period.querySelector('span').textContent = note.period;
  else period.remove();
  const body = content.querySelector('.blog-post');
  body.innerHTML = render(note);
  for (const box of body.querySelectorAll('input[type=checkbox]')) box.disabled = true;
  content.querySelector('.blog-tags').textContent = note.tags.map(tag => '#' + tag).join(' ');
  content.hidden = false;
}

function showList(posts) {
  const section = params.get('section');
  const filter = Object.hasOwn(sections, section);
  if (filter) {
    field('reader-section').textContent = '🔒 ' + sections[section];
    back.href = '/' + section + '/';
    back.dataset.en = '← ' + sections[section];
    if (!ko()) back.textContent = back.dataset.en;
  }
  const list = field('private-list');
  for (const post of posts) {
    if (filter && post.section !== section) continue;
    const item = document.createElement('li');
    item.className = 'retro-item';
    const link = document.createElement('a');
    link.className = 'retro-item-title';
    link.href = '/admin/private/?id=' + encodeURIComponent(post.id);
    link.textContent = post.title;
    const time = document.createElement('time');
    time.dateTime = new Date(post.updated).toISOString();
    time.textContent = new Date(post.updated).toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
    item.append(time, link);
    list.append(item);
  }
  if (!list.children.length) {
    status.dataset.i18n = '';
    status.dataset.en = 'No private posts yet.';
    status.dataset.ko = '아직 저장한 비밀글이 없습니다.';
    status.textContent = ko() ? status.dataset.ko : status.dataset.en;
  }
}

async function read() {
  const id = params.get('id');
  const response = await fetch('/api/private-posts' + (id ? '/' + encodeURIComponent(id) : ''), {
    cache: 'no-store', redirect: 'error'
  });
  if (response.status === 401) return location.replace('/admin/');
  if (!response.ok) throw new Error();
  const data = await response.json();
  status.textContent = '';
  if (id) showPost(id, data.note);
  else showList(data);
}

field('logout').onclick = async () => {
  const response = await fetch('/api/logout', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}'
  });
  if (response.ok || response.status === 401) location.replace('/admin/');
};
window.addEventListener('pagehide', () => { document.querySelector('.private-reader').hidden = true; });
window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
read().catch(() => {
  status.textContent = ko() ? '비밀글을 불러올 수 없습니다.' : 'Could not load private posts.';
});
