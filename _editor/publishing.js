import { postFilename, readNote } from './markdown';

const field = id => document.getElementById(id);

export function setupPublishing({ snapshot, save, commitTags, load, localize }) {
  const select = field('published-posts');
  const publish = field('publish');
  const remove = field('remove-post');
  const edit = field('load-post');
  const status = field('publish-status');
  const commit = field('commit-link');
  const panel = document.querySelector('.composer');
  const postUrl = name => '/api/posts/' + encodeURIComponent(name);
  let watching;

  async function api(path, method = 'GET', data) {
    const result = await fetch(path, {
      method, redirect: 'error', cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: data && JSON.stringify(data)
    });
    if (result.status === 401) field('relogin').hidden = false;
    if (result.status === 204) return;
    const value = await result.json();
    if (!result.ok) throw new Error(value.error || 'GitHub request failed');
    return value;
  }

  function show(remote) {
    field('remote-name').textContent = remote ? '_posts/' + remote.name : '';
    publish.dataset.en = remote ? 'Update' : 'Publish';
    publish.dataset.ko = remote ? '수정 발행' : '발행';
    publish.textContent = localize(publish.dataset.en, publish.dataset.ko);
    remove.hidden = !remote;
  }

  async function list() {
    const posts = await api('/api/posts');
    select.length = 1;
    for (const post of posts) select.add(new Option(post.name, post.name));
    edit.disabled = true;
  }

  async function watch(sha, attempt = 0) {
    if (watching !== sha) return;
    const pending = localize('Committed. Check GitHub Pages for deployment.', '커밋 완료 · GitHub Pages에서 배포 상태를 확인하세요.');
    try {
      const result = await api('/api/deployment');
      if (watching !== sha) return;
      if (result.commit === sha && result.status === 'built') {
        status.textContent = localize('Published on GitHub Pages.', 'GitHub Pages 배포 완료');
      } else if (result.commit === sha && result.status === 'errored') {
        status.textContent = localize('Committed, but deployment failed.', '커밋 완료 · 배포 실패');
      } else if (attempt < 24) {
        setTimeout(() => watch(sha, attempt + 1), 5000);
      } else status.textContent = pending;
    } catch {
      if (watching === sha) status.textContent = pending;
    }
  }

  async function run(action) {
    if (panel.inert) return;
    panel.inert = true;
    watching = null;
    commit.hidden = true;
    status.textContent = localize('Connecting to GitHub…', 'GitHub 연결 중…');
    try {
      if (!await save()) throw new Error(localize('Save the draft first.', '초안을 먼저 저장하세요.'));
      await action();
    } catch (error) {
      status.textContent = error.message;
    } finally {
      panel.inert = false;
    }
  }

  function open(post, id) {
    load({ ...readNote(post.content, post.name, 'posts'), id: id || crypto.randomUUID(),
      remote: { name: post.name, sha: post.sha } });
  }

  select.onchange = () => { edit.disabled = !select.value; };
  edit.onclick = () => run(async () => {
    open(await api(postUrl(select.value)));
    status.textContent = localize('Loaded from GitHub.', 'GitHub에서 불러왔습니다.');
  });

  function submit(deleting) {
    commitTags();
    const note = snapshot();
    if (!deleting && (!note.title || !note.source.trim())) {
      status.textContent = localize('Enter a title and body.', '제목과 본문을 입력하세요.');
      return;
    }
    const name = note.remote?.name || postFilename(note.title);
    const question = deleting
      ? localize('Delete this public post? Images will remain.', '공개 글을 삭제할까요? 첨부 이미지는 유지됩니다.')
      : localize('Publish this draft and its images to the public blog?', '이 글과 첨부 이미지를 블로그에 공개할까요?');
    if (!confirm(question + '\nJungSeong.github.io · master\n_posts/' + name)) return;
    run(async () => {
      const method = deleting ? 'DELETE' : note.remote ? 'PUT' : 'POST';
      const body = { sha: note.remote?.sha };
      if (!deleting) {
        const { title, korean, period, section, tags, source, images } = note;
        const used = Object.fromEntries(Object.entries(images).filter(([ref]) => source.includes('](' + ref + ')')));
        body.note = { title, korean, period, section, tags, source, images: used };
      }
      const result = await api(postUrl(name), method, body);
      commit.href = 'https://github.com/JungSeong/JungSeong.github.io/commit/' + result.commit;
      commit.textContent = result.commit.slice(0, 7);
      commit.hidden = false;
      status.textContent = localize('Committed · waiting for deployment…', '커밋 완료 · 배포 대기 중…');
      watching = result.commit;
      watch(result.commit);
      if (deleting) load({ ...note, remote: undefined });
      else open(result.post, note.id);
      await save();
      await list();
    });
  }
  publish.onclick = () => submit(false);
  remove.onclick = () => submit(true);
  field('logout').onclick = async () => {
    if (panel.inert) return;
    try {
      await save();
      await api('/api/logout', 'POST', {});
      location.replace('/admin/');
    } catch (error) {
      status.textContent = error.message;
    }
  };
  list().catch(error => { status.textContent = error.message; });
  return { show };
}
