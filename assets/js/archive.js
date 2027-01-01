(() => {
  const archive = document.querySelector('.archive');
  const input = archive.querySelector('#title-search');
  const filters = archive.querySelector('.tag-filters');
  const all = filters.querySelector('#all-tags');
  const empty = archive.querySelector('#archive-empty');
  const normalize = text => text.trim().normalize('NFC').toLowerCase();
  const selected = new Set();
  const counts = new Map();
  const posts = Array.from(archive.querySelectorAll('.retro-item'), item => {
    const { en, ko } = item.querySelector('a').dataset;
    const tags = new Set(Array.from(item.querySelectorAll('[data-tag]'), button => button.dataset.tag));
    for (const tag of tags) counts.set(tag, (counts.get(tag) || 0) + 1);
    return { item, titles: [normalize(en), normalize(ko)], tags };
  });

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

  function update() {
    const term = normalize(input.value);
    const korean = document.documentElement.lang === 'ko';
    let total = 0;
    for (const { item, titles, tags } of posts) {
      item.hidden = !titles.some(title => title.includes(term)) || ![...selected].every(tag => tags.has(tag));
      if (!item.hidden) total++;
    }
    all.setAttribute('aria-pressed', String(!selected.size));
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
    if (!tag) {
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
  update();
})();
