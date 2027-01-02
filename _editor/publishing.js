import { postFilename, readNote } from './markdown';

const field = id => document.getElementById(id);

export function setupPublishing({ snapshot, save, commitTags, load, localize, privateSaved, removeLocalDraft }) {
  const select = field('published-posts');
  const publish = field('publish');
  const remove = field('remove-post');
  const edit = field('load-post');
  const status = field('publish-status');
  const commit = field('commit-link');
  const panel = document.querySelector('.composer');
  const privacy = field('private-post');
  const star = field('selected-post');
  const settings = field('post-settings');
  const options = field('post-options');
  const back = field('settings-back');
  const apply = field('settings-apply');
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

  function show(remote, isPrivate) {
    field('publisher-target').textContent = isPrivate ? 'JungSeong · Cloudflare' : 'JungSeong · master';
    privacy.checked = isPrivate;
    privacy.disabled = false;
    field('release-hint').hidden = field('hide-hint').hidden = true;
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

  function visibilityChanged() {
    const wasPrivate = !!snapshot().private;
    const releasing = wasPrivate && !privacy.checked;
    const hiding = !wasPrivate && privacy.checked;
    field('release-hint').hidden = !releasing;
    field('hide-hint').hidden = !hiding;
    publish.dataset.en = releasing ? 'Make public…' : hiding ? 'Make private…' : wasPrivate ? 'Save privately' : 'Update';
    publish.dataset.ko = releasing ? '공개 전환…' : hiding ? '비밀글 전환…' : wasPrivate ? '비밀글 저장' : '수정 발행';
    publish.textContent = localize(publish.dataset.en, publish.dataset.ko);
    if (settings.open) describeOptions();
  }

  function describeOptions() {
    const changing = privacy.checked !== !!snapshot().private;
    field('settings-heading').textContent = localize('Post settings', '글 설정');
    field('settings-hint').textContent = changing ? field(privacy.checked ? 'hide-hint' : 'release-hint').textContent :
      privacy.checked ? localize('Only you can read this post, even if selected.', '관리자만 볼 수 있습니다. SELECTED를 켜도 비공개 상태가 유지됩니다.') :
        localize('Highlight this public post with an orange star.', '누구나 볼 수 있는 글입니다. SELECTED를 켜면 목록에서 주황색 별표로 강조됩니다.');
    back.textContent = localize('Edit post', '본문 편집');
    apply.textContent = changing ? publish.textContent : localize('Save changes', '변경 저장');
  }

  function openSettings(note = snapshot()) {
    field('settings-title').textContent = note.title;
    field('settings-hint').before(options);
    describeOptions();
    settings.oncancel = () => {
      star.checked = note.selected;
      privacy.checked = !!note.private;
      visibilityChanged();
      publish.before(options);
    };
    back.onclick = () => {
      settings.oncancel();
      settings.close();
    };
    apply.onclick = () => {
      publish.before(options);
      if (privacy.checked !== !!note.private) return confirmVisibility(note, true);
      settings.close();
      if (star.checked !== note.selected) star.onchange();
      submit(false);
    };
    if (!settings.open) settings.showModal();
    else back.focus();
  }

  function confirmVisibility(note, fromSettings = false) {
    const hiding = !note.private;
    field('settings-heading').textContent = hiding ? localize('Make this post private?', '비밀글로 전환할까요?') :
      localize('Make this post public?', '이 글을 공개할까요?');
    field('settings-title').textContent = note.title;
    field('settings-hint').textContent = hiding ? localize(
      'After saving a private copy, the post and its own editor uploads will come off the blog on redeployment. Git history, caches and external images may remain public.',
      '비밀글을 먼저 저장하고, 다음 배포 때 공개 글과 이 글에 첨부한 이미지를 내립니다. 이전 Git 기록과 캐시, 외부 이미지는 계속 공개될 수 있습니다.') : localize(
      'The post and its attached images will be public on GitHub and may remain in commit history even after deletion.',
      '본문과 첨부 이미지가 공개 GitHub 저장소에 올라갑니다. 누구나 볼 수 있고, 나중에 삭제해도 커밋 기록에 남을 수 있습니다.');
    back.textContent = localize('Go back', '돌아가기');
    apply.textContent = hiding ? localize('Make private', '비밀글로 전환') : localize('Publish publicly', '공개 발행');
    settings.oncancel = () => {
      if (fromSettings) star.checked = note.selected;
      privacy.checked = !!note.private;
      visibilityChanged();
    };
    back.onclick = () => {
      settings.close();
      if (fromSettings) {
        privacy.checked = !!note.private;
        visibilityChanged();
        return openSettings(note);
      }
      settings.oncancel();
    };
    apply.onclick = () => {
      settings.close();
      if (fromSettings && !hiding && star.checked !== note.selected) star.onchange();
      submit(false, true);
    };
    if (!settings.open) settings.showModal();
    else back.focus();
  }

  async function list() {
    const [privatePosts, posts] = await Promise.allSettled([api(privateUrl()), api('/api/posts')]);
    select.length = 1;
    for (const post of privatePosts.value || []) select.add(new Option('🔒 ' + post.title, post.id));
    for (const post of posts.value || []) select.add(new Option(post.name, post.name));
    selectRemote(snapshot().remote);
    if (privatePosts.reason || posts.reason) throw privatePosts.reason || posts.reason;
  }

  async function watch(sha, attempt = 0, hiding = false) {
    if (watching !== sha) return;
    const pending = hiding ? localize('Private copy saved. Check Pages to verify removal.', '비밀글 저장 완료 · Pages에서 공개 글이 내려갔는지 확인하세요.') :
      localize('Committed. Check GitHub Pages for deployment.', '커밋 완료 · GitHub Pages에서 배포 상태를 확인하세요.');
    try {
      const result = await api('/api/deployment');
      if (watching !== sha) return;
      if (result.commit === sha && result.status === 'built') {
        status.textContent = hiding ? localize('Private post saved. Public page removed.', '비밀글 전환 및 공개 페이지 삭제 완료') :
          localize('Published on GitHub Pages.', 'GitHub Pages 배포 완료');
      } else if (result.commit === sha && result.status === 'errored') {
        status.textContent = hiding ? localize('Deployment failed. The post may still be public.', '배포 실패 · 기존 글이 계속 공개될 수 있습니다.') :
          localize('Committed, but deployment failed.', '커밋 완료 · 배포 실패');
      } else if (attempt < 24) {
        setTimeout(() => watch(sha, attempt + 1, hiding), 5000);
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

  function submit(deleting, confirmed = false) {
    commitTags();
    const note = snapshot();
    if (!deleting && (!note.title || !note.source.trim())) {
      status.textContent = localize('Enter a title and body.', '제목과 본문을 입력하세요.');
      return;
    }
    const { title, period, section, tags, selected, source, images } = note;
    const used = Object.fromEntries(Object.entries(images).filter(([ref]) => source.includes('](' + ref + ')')));
    const data = { title, period, section, tags, selected, source, images: used };
    if (!deleting && privacy.checked !== !!note.private && !confirmed) return confirmVisibility(note);
    if (confirmed && !note.private) {
      return run(async () => {
        const result = await api('/api/make-private/' + encodeURIComponent(note.remote.name), 'POST', {
          confirmPrivate: true, sha: note.remote.sha, note: { ...data, private: true }
        });
        history.replaceState(null, '', '?private=' + result.remote.id);
        await editPrivate(result.remote.id);
        await removeLocalDraft(note.id);
        status.textContent = localize('Private copy saved. Waiting for public removal…', '비밀글 저장 완료 · 공개 페이지 삭제 배포 대기 중…');
        watching = result.commit;
        watch(result.commit, 0, true);
        await list();
      }, true);
    }
    const release = confirmed && note.private;
    const method = deleting ? 'DELETE' : note.remote && !release ? 'PUT' : 'POST';
    if (note.private && !release) {
      if (deleting && !confirm(localize('Delete this private post and its images?', '비밀글과 첨부 이미지를 삭제할까요?'))) return;
      return run(async () => {
        const result = await api(privateUrl(note.remote?.id), method, {
          version: note.remote?.version, note: deleting ? undefined : { ...data, private: true, originalName: note.originalName }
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
    const name = note.remote?.name || note.originalName || postFilename(note.title);
    const question = deleting
      ? localize('Delete this public post? Images will remain.', '공개 글을 삭제할까요? 첨부 이미지는 유지됩니다.')
      : localize('Publish this draft and its images to the public blog?', '이 글과 첨부 이미지를 블로그에 공개할까요?');
    if (!release && !confirm(question + '\nJungSeong.github.io · master\n_posts/' + name)) return;
    run(async () => {
      const body = release ? { confirmPublic: true, remote: note.remote, privateDraft: note.privateDraft } : { sha: note.remote?.sha };
      if (!deleting) body.note = data;
      const result = await api(release ? '/api/publish-private/' + encodeURIComponent(name) : postUrl(name), method, body);
      if (release) {
        history.replaceState(null, '', '?edit=' + encodeURIComponent(name));
        if (note.privateDraft && !result.cleanupPending) {
          field('drafts').querySelector('[value="private:' + note.privateDraft.id + '"]')?.remove();
        }
      }
      commit.href = 'https://github.com/JungSeong/JungSeong.github.io/commit/' + result.commit;
      commit.textContent = result.commit.slice(0, 7);
      commit.hidden = false;
      status.textContent = localize('Committed · waiting for deployment…', '커밋 완료 · 배포 대기 중…');
      if (result.cleanupPending) {
        status.textContent = localize('Published. Check the remaining private copy.', '공개 커밋 완료 · 남은 비밀글이나 초안을 확인하세요.');
      } else {
        watching = result.commit;
        watch(result.commit);
      }
      if (deleting) load({ ...note, remote: undefined });
      else open(result.post, note.id);
      await save();
      await list();
    }, release);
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
  const openFromLink = editPost => (id, settings) => run(async () => {
    await editPost(id);
    if (settings && snapshot().section === 'posts') openSettings();
  });
  return { show, api, visibilityChanged, editPublic: openFromLink(editPublic), editPrivate: openFromLink(editPrivate) };
}
