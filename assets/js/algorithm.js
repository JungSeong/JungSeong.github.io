(() => {
  const find = selector => document.querySelector(selector);
  const data = { leetcode: JSON.parse(find('#ps-archive').textContent) };
  const tabs = document.querySelectorAll('.ps-tabs button');
  const calendar = find('#ps-calendar');
  const detail = find('#ps-detail');
  const kst = iso => new Date(Date.parse(iso) + 9 * 3600000).toISOString().slice(0, 10);
  const text = (en, ko) => document.documentElement.lang === 'ko' ? ko : en;
  let source = 'leetcode';

  function tierName(tier) {
    if (!tier) return 'Unrated';
    if (tier === 31) return 'Master';
    const ranks = ['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Ruby'];
    return ranks[Math.floor((tier - 1) / 5)] + ' ' + ['V', 'IV', 'III', 'II', 'I'][(tier - 1) % 5];
  }

  function render() {
    const { leetcode, solved } = data;
    for (const [name, stats] of Object.entries(data)) {
      find('#' + name + ' strong').textContent = stats.total.toLocaleString('en-US');
      find('#' + name + ' small').textContent = text('Updated ', '갱신일 ') + kst(stats.updated) + ' KST';
    }
    for (const [level, value] of Object.entries(leetcode.levels)) {
      const row = find('.ps-levels .' + level);
      row.hidden = level === 'unknown' && !value;
      row.querySelector('span').style.width = 100 * value / leetcode.total + '%';
      row.lastElementChild.textContent = value;
    }
    if (solved) {
      find('#ps-tier').hidden = false;
      find('#ps-tier').textContent = tierName(solved.tier);
      find('#rating').textContent = solved.rating.toLocaleString('en-US');
      for (const key of ['currentStreak', 'maxStreak']) {
        const n = solved[key];
        find('#' + key).textContent = n + text(n === 1 ? ' day' : ' days', '일');
      }
      find('#solved a').href = 'https://solved.ac/profile/' + encodeURIComponent(solved.handle);
      find('[data-source="solved"]').disabled = false;
    }
    drawCalendar();
  }

  function drawCalendar() {
    const { days, updated } = data[source];
    const end = new Date(kst(updated));
    const start = Number(end) - 364 * 86400000;
    const month = new Intl.DateTimeFormat(text('en', 'ko'), { month: 'short', timeZone: 'UTC' });
    const fragment = document.createDocumentFragment();
    function place(element, row, col) {
      const position = row + ' / ' + col;
      element.style.setProperty('--position', position);
      const compact = col > 27 ? (row + 9) + ' / ' + (col - 26) : position;
      element.style.setProperty('--compact', compact);
      fragment.append(element);
    }
    function label(value, row, col) {
      const span = document.createElement('span');
      span.textContent = value;
      place(span, row, col);
    }
    text(['Mon', 'Wed', 'Fri'], ['월', '수', '금']).forEach((name, i) => {
      label(name, 3 + 2 * i, 1);
      label(name, 12 + 2 * i, 1);
      fragment.lastChild.className = 'second-half';
    });
    let total = 0;
    for (let i = 0; i < 365; i++) {
      const date = new Date(start + i * 86400000);
      const key = date.toISOString().slice(0, 10);
      const week = Math.floor((i + end.getUTCDay()) / 7);
      if ((date.getUTCDate() === 1 || (i === 0 && date.getUTCDate() < 8)) && week < 51) {
        label(month.format(date), 1, week + 2);
        if (week > 23 && week < 26) fragment.lastChild.style.setProperty('--compact', '10 / 2');
      }
      const value = days[key] || 0;
      total += value;
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.tabIndex = i === 364 ? 0 : -1;
      cell.title = key + ' · ' + activity(value);
      cell.setAttribute('aria-label', cell.title);
      if (value) cell.dataset.level = Math.min(value, 4);
      place(cell, 2 + date.getUTCDay(), week + 2);
    }
    calendar.replaceChildren(fragment);
    calendar.parentNode.scrollLeft = calendar.scrollWidth;
    detail.textContent = text('365 days', '최근 365일') + ' · ' + activity(total);
  }

  function activity(n) {
    return source === 'leetcode'
      ? text(n + ' LeetHub commit' + (n === 1 ? '' : 's'), 'LeetHub 커밋 ' + n + '건')
      : text(n + ' solved', n + '문제 풀이');
  }

  for (const event of ['pointerover', 'focusin', 'click']) {
    calendar.addEventListener(event, e => {
      if (e.target.title) detail.textContent = e.target.title;
    });
  }
  calendar.addEventListener('keydown', e => {
    const offset = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (!offset) return;
    e.preventDefault();
    const cells = Array.from(calendar.querySelectorAll('button'));
    const next = cells[cells.indexOf(e.target) + offset];
    if (next) {
      calendar.querySelector('[tabindex="0"]').tabIndex = -1;
      next.tabIndex = 0;
      next.focus();
    }
  });
  tabs.forEach(tab => tab.addEventListener('click', () => {
    source = tab.dataset.source;
    tabs.forEach(button => button.setAttribute('aria-pressed', button === tab));
    drawCalendar();
  }));
  window.addEventListener('languagechange', render);
  render();
  fetch(document.currentScript.dataset.endpoint, { credentials: 'omit', signal: AbortSignal.timeout(8000) })
    .then(response => response.ok && response.json())
    .then(stats => {
      if (stats.leetcode) data.leetcode = stats.leetcode;
      if (stats.solved) data.solved = stats.solved;
      render();
    })
    .catch(() => { /* Keep the dated archive if the Worker is offline. */ });
})();
