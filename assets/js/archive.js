(() => {
  const archive = document.querySelector('.archive');
  const input = archive.querySelector('#title-search');
  const filters = archive.querySelector('.tag-filters');
  const all = filters.querySelector('#all-tags');
  const star = filters.querySelector('#selected-filter');
  let starredOnly = false;
  const empty = archive.querySelector('#archive-empty');
  const normalize = text => text.trim().normalize('NFC').toLowerCase();
  const selected = new Set();
  const list = archive.querySelector('.retro-list');
  let posts;

  function rebuild() {
    const counts = new Map();
    posts = Array.from(list.children, item => {
      const { en, ko } = item.querySelector('.retro-item-title').dataset;
      const tags = new Set(Array.from(item.querySelectorAll('[data-tag]'), button => button.dataset.tag));
      for (const tag of tags) counts.set(tag, (counts.get(tag) || 0) + 1);
      return { item, titles: [normalize(en), normalize(ko)], tags };
    });
    for (const tag of selected) if (!counts.has(tag)) selected.delete(tag);
    filters.querySelectorAll('[data-tag]').forEach(button => button.remove());
    all.querySelector('small').textContent = posts.length;
    for (const [tag, count] of [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.tag = tag;
      const number = document.createElement('small');
      number.textContent = count;
      button.append(tag + ' ', number);
      filters.append(button);
    }
    update();
  }

  function privateCard(post, admin) {
    const item = archive.querySelector('#private-card').content.firstElementChild.cloneNode(true);
    item.dataset.privateId = post.id;
    if (star && post.selected) item.classList.add('selected');
    else item.querySelector('.selected-label')?.remove();
    const time = item.querySelector('time');
    const date = new Date(post.updated);
    time.dateTime = date.toISOString();
    time.textContent = date.toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' }).replaceAll('-', '.');
    const badge = item.querySelector('.lock-label span');
    badge.textContent = document.documentElement.lang === 'ko' ? badge.dataset.ko : badge.dataset.en;
    const link = item.querySelector('.retro-item-title');
    link.href = admin + '/admin/private/?id=' + encodeURIComponent(post.id);
    link.textContent = link.dataset.en = link.dataset.ko = post.title;
    for (const tag of post.tags) {
      if (['study', 'tech', 'hobby'].includes(tag)) continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.tag = tag;
      button.textContent = '#' + tag;
      item.querySelector('.note-tags').append(button);
    }
    if (post.period) item.querySelector('.post-period span').textContent = post.period;
    else item.querySelector('.post-period').remove();
    return item;
  }

  archive.addEventListener('private-posts', ({ detail: { cards, admin } }) => {
    list.querySelectorAll('[data-private-id]').forEach(item => item.remove());
    const items = [...list.children, ...cards.map(post => privateCard(post, admin))];
    const timestamp = item => Date.parse(item.querySelector('time').dateTime);
    items.sort((a, b) => timestamp(b) - timestamp(a));
    list.replaceChildren(...items);
    rebuild();
  });

  function update() {
    const term = normalize(input.value);
    const korean = document.documentElement.lang === 'ko';
    let total = 0;
    for (const { item, titles, tags } of posts) {
      item.hidden = (starredOnly && !item.classList.contains('selected')) ||
        !titles.some(title => title.includes(term)) || ![...selected].every(tag => tags.has(tag));
      if (!item.hidden) total++;
    }
    all.setAttribute('aria-pressed', String(!selected.size && !starredOnly));
    star?.setAttribute('aria-pressed', String(starredOnly));
    for (const button of archive.querySelectorAll('[data-tag]')) {
      button.setAttribute('aria-pressed', String(selected.has(button.dataset.tag)));
    }
    archive.querySelector('#result-count').textContent = korean ? '글 ' + total + '개' : total + (total === 1 ? ' post' : ' posts');
    empty.hidden = total > 0;
    empty.querySelector('button').hidden = !posts.length;
    empty.querySelector('p').textContent = posts.length
      ? (korean ? '검색 조건에 맞는 글이 없습니다.' : 'No matching posts.')
      : (korean ? '아직 작성한 글이 없습니다.' : 'No posts yet.');
  }

  archive.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || button.matches('.post-delete')) return;
    const tag = button.dataset.tag;
    if (button === star) {
      starredOnly = !starredOnly;
    } else if (!tag) {
      starredOnly = false;
      selected.clear();
      if (button !== all) {
        input.value = '';
        input.focus();
      }
    } else if (!selected.delete(tag)) {
      selected.add(tag);
    }
    update();
  });
  input.addEventListener('input', update);
  window.addEventListener('languagechange', update);
  rebuild();
})();
