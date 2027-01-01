(() => {
  const admin = document.currentScript.dataset.admin;
  const account = document.querySelector('.account-action');
  const write = document.querySelector('.write-note');
  const localDraft = write && !write.hidden;
  const key = 'blog-session-ref';
  const marker = new URLSearchParams(location.hash.slice(1));
  const ko = () => document.documentElement.lang === 'ko';
  const saved = JSON.parse(sessionStorage.getItem('blog-return') || 'null');
  sessionStorage.removeItem('blog-return');
  const deleted = marker.get('blog-deleted');
  if (marker.has('blog-login') || marker.has('blog-logout') || deleted) {
    const clean = new URL(location.href);
    clean.hash = marker.get('anchor') || '';
    history.replaceState(history.state, '', clean);
    if (/^[a-f0-9]{64}$/.test(marker.get('blog-login'))) localStorage.setItem(key, marker.get('blog-login'));
    if (marker.has('blog-logout')) localStorage.removeItem(key);
  }
  if (deleted && saved?.post === deleted) {
    for (const item of document.querySelectorAll('.retro-item[data-post-file]')) {
      if (item.dataset.postFile === deleted) item.remove();
    }
    const notice = document.createElement('p');
    notice.role = 'status';
    notice.textContent = ko() ? '글을 삭제했습니다. 공개 페이지에 반영되기까지 잠시 걸립니다.'
      : 'Post deleted. GitHub Pages will update shortly.';
    document.querySelector('.page-heading')?.after(notice);
  }

  function action(path, params = {}) {
    const url = new URL(path, admin);
    url.search = new URLSearchParams({ return_to: location.href, ...params });
    return url.href;
  }

  function remember(post) {
    const tags = [...document.querySelectorAll('.tag-filters [data-tag][aria-pressed="true"]')];
    sessionStorage.setItem('blog-return', JSON.stringify({
      post, url: location.href, y: scrollY, query: document.querySelector('#title-search')?.value,
      tags: tags.map(button => button.dataset.tag)
    }));
  }

  function confirmAction(params) {
    remember(params.post);
    location.assign(action('/admin/confirm/', {
      ...params, lang: document.documentElement.lang, theme: document.documentElement.dataset.theme
    }));
  }

  let signedIn = false;
  let timer;
  function display(active) {
    clearTimeout(timer);
    signedIn = active;
    account.dataset.en = active ? 'Sign Out' : 'Sign In';
    account.dataset.ko = active ? '로그아웃' : '로그인';
    account.textContent = ko() ? account.dataset.ko : account.dataset.en;
    account.href = active ? action('/admin/confirm/', { action: 'logout' }) : action('/auth/login');
    if (write) {
      const library = document.querySelector('.private-notes');
      library.hidden = !active;
      library.href = admin + '/admin/private/?section=' + write.hash.slice(1);
      write.hidden = !active && !localDraft;
      write.href = (active ? admin : '') + '/admin/editor/' + write.hash;
    }
    document.querySelectorAll('.post-actions').forEach(actions => actions.remove());
    if (!active) return;
    for (const item of document.querySelectorAll('[data-post-file]')) {
      const post = item.dataset.postFile;
      if (!post.endsWith('.md')) continue;
      const actions = document.createElement('div');
      actions.className = 'post-actions';
      const edit = document.createElement('a');
      edit.className = 'post-edit';
      edit.href = admin + '/admin/editor/?edit=' + encodeURIComponent(post);
      edit.innerHTML = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 16 16" fill="currentColor"><path d="M11 1h2v1h1v1h1v2h-2V4h-1V3h-1zM9 3l4 4-7 7H2v-4zm-5 8v1h1l1-1-1-1z" fill-rule="evenodd"/></svg>';
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'post-delete';
      button.textContent = '×';
      const title = item.querySelector('.retro-item-title, h1');
      edit.dataset.ariaLabelEn = 'Edit post · ' + title.dataset.en;
      edit.dataset.ariaLabelKo = '글 수정 · ' + title.dataset.ko;
      edit.setAttribute('aria-label', ko() ? edit.dataset.ariaLabelKo : edit.dataset.ariaLabelEn);
      button.dataset.ariaLabelEn = 'Delete post · ' + title.dataset.en;
      button.dataset.ariaLabelKo = '글 삭제 · ' + title.dataset.ko;
      button.setAttribute('aria-label', ko() ? button.dataset.ariaLabelKo : button.dataset.ariaLabelEn);
      button.onclick = () => confirmAction({ post, section: item.dataset.section || '' });
      actions.append(edit, button);
      item.append(actions);
    }
  }

  // This reference can only read the expiry time. The Worker checks its own
  // first-party cookie again before showing the confirmation page or editing.
  async function refresh() {
    const ref = localStorage.getItem(key);
    if (!ref) return display(false);
    try {
      const response = await fetch(admin + '/auth/status?ref=' + encodeURIComponent(ref), {
        credentials: 'omit', cache: 'no-store'
      });
      if (!response.ok) throw new Error();
      const { expires } = await response.json();
      if (localStorage.getItem(key) !== ref) return;
      const remaining = expires - Date.now();
      display(remaining > 0);
      if (remaining > 0) timer = setTimeout(refresh, remaining);
      else localStorage.removeItem(key);
    } catch {
      display(false);
    }
  }

  account.onclick = event => {
    event.preventDefault();
    if (signedIn) return confirmAction({ action: 'logout' });
    remember();
    location.assign(action('/auth/login'));
  };
  window.addEventListener('storage', event => { if (event.key === key) refresh(); });
  window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
  document.addEventListener('DOMContentLoaded', () => {
    refresh();
    if (saved?.url !== location.href) return;
    const input = document.querySelector('#title-search');
    if (input) {
      input.value = saved.query || '';
      input.dispatchEvent(new Event('input'));
      for (const tag of document.querySelectorAll('.tag-filters [data-tag]')) {
        if (saved.tags.includes(tag.dataset.tag)) tag.click();
      }
    }
    window.scrollTo(0, saved.y);
  });
})();
