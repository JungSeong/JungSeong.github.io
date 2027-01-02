import { postFilename, readNote } from './markdown';

const field = id => document.getElementById(id);

export function setupPublishing({ snapshot, save, commitTags, load, localize, privateSaved }) {
  const select = field('published-posts');
  const publish = field('publish');
  const remove = field('remove-post');
  const edit = field('load-post');
  const status = field('publish-status');
  const commit = field('commit-link');
  const panel = document.querySelector('.composer');
  const postUrl = name => '/api/posts/' + encodeURIComponent(name);
  const privateUrl = id => '/api/private-posts' + (id ? '/' + encodeURIComponent(id) : '');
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

  function selectRemote(remote) {
    select.value = remote?.name || remote?.id || '';
    updateActions();
  }

  function updateActions() {
    edit.disabled = !select.value;
    const read = field('read-private');
    read.hidden = !select.value || select.value.endsWith('.md');
    if (!read.hidden) read.href = '/admin/private/?id=' + encodeURIComponent(select.value);
  }

  function show(remote, isPrivate, hasDraft = false) {
    field('publisher-target').textContent = isPrivate ? 'JungSeong · Cloudflare' : 'JungSeong · master';
    field('private-post').checked = isPrivate;
    field('private-post').disabled = !!remote || hasDraft;
    field('private-hint').hidden = !isPrivate;
    for (const id of ['download', 'draft-hint']) field(id).hidden = isPrivate;
    field('remote-name').textContent = remote?.name ? '_posts/' + remote.name : '';
    selectRemote(remote);
    publish.dataset.en = isPrivate ? 'Save privately' : remote ? 'Update' : 'Publish';
    publish.dataset.ko = isPrivate ? '비밀글 저장' : remote ? '수정 발행' : '발행';
    publish.textContent = localize(publish.dataset.en, publish.dataset.ko);
    remove.hidden = !remote;
    if (isPrivate) {
      watching = null;
      commit.hidden = true;
      status.textContent = '';
    }
  }

  async function list() {
    const [privatePosts, posts] = await Promise.allSettled([api(privateUrl()), api('/api/posts')]);
    select.length = 1;
    for (const post of privatePosts.value || []) select.add(new Option('🔒 ' + post.title, post.id));
    for (const post of posts.value || []) select.add(new Option(post.name, post.name));
    selectRemote(snapshot().remote);
    if (privatePosts.reason || posts.reason) throw privatePosts.reason || posts.reason;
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

  async function run(action, savingPrivate = false) {
    if (panel.inert) return;
    panel.inert = true;
    watching = null;
    commit.hidden = true;
    status.textContent = localize('Working…', '처리 중…');
    try {
      if (!savingPrivate && !await save()) {
        status.textContent = '';
        return;
      }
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

  async function editPublic(name) {
    open(await api(postUrl(name)));
    status.textContent = localize('Loaded from GitHub.', 'GitHub에서 불러왔습니다.');
  }

  async function editPrivate(key) {
    const { id, version, note } = await api(privateUrl(key));
    load({ ...note, private: true, remote: { id, version } });
    status.textContent = localize('Private post loaded.', '비밀글을 불러왔습니다.');
  }

  select.onchange = updateActions;
  edit.onclick = () => run(() => select.value.endsWith('.md') ? editPublic(select.value) : editPrivate(select.value));

  function submit(deleting) {
    commitTags();
    const note = snapshot();
    if (!deleting && (!note.title || !note.source.trim())) {
      status.textContent = localize('Enter a title and body.', '제목과 본문을 입력하세요.');
      return;
    }
    const { title, period, section, tags, selected, source, images } = note;
    const used = Object.fromEntries(Object.entries(images).filter(([ref]) => source.includes('](' + ref + ')')));
    const data = { title, period, section, tags, selected, source, images: used };
    const method = deleting ? 'DELETE' : note.remote ? 'PUT' : 'POST';
    if (note.private) {
      if (deleting && !confirm(localize('Delete this private post and its images?', '비밀글과 첨부 이미지를 삭제할까요?'))) return;
      return run(async () => {
        const result = await api(privateUrl(note.remote?.id), method, {
          version: note.remote?.version, note: deleting ? undefined : { ...data, private: true }
        });
        if (deleting) load();
        else await privateSaved(result);
        status.textContent = deleting ? localize('Private post deleted.', '비밀글 삭제 완료') : localize('Saved privately.', '비밀글 저장 완료');
        if (note.privateDraft) {
          const { id, version } = note.privateDraft;
          await api('/api/private-drafts/' + id, 'DELETE', { version });
          field('drafts').querySelector('[value="private:' + id + '"]')?.remove();
        }
        await list();
      }, true);
    }
    const name = note.remote?.name || postFilename(note.title);
    const question = deleting
      ? localize('Delete this public post? Images will remain.', '공개 글을 삭제할까요? 첨부 이미지는 유지됩니다.')
      : localize('Publish this draft and its images to the public blog?', '이 글과 첨부 이미지를 블로그에 공개할까요?');
    if (!confirm(question + '\nJungSeong.github.io · master\n_posts/' + name)) return;
    run(async () => {
      const body = { sha: note.remote?.sha };
      if (!deleting) body.note = data;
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
      if (!await save()) return;
      await api('/api/logout', 'POST', {});
      load();
      location.replace('/admin/');
    } catch (error) {
      status.textContent = error.message;
    }
  };
  list().catch(error => { status.textContent = error.message; });
  return { show, api, editPublic: name => run(() => editPublic(name)), editPrivate: id => run(() => editPrivate(id)) };
}
