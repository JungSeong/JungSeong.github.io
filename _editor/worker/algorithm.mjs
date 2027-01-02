import archive from '../../_data/leetcode.json' with { type: 'json' };

const repo = 'JungSeong/Algorithm';
const github = 'https://api.github.com/repos/' + repo;
const day = 86400000;
const kstDate = time => new Date(time + 9 * 3600000).toISOString().slice(0, 10);
const count = n => Number.isSafeInteger(n) && n >= 0;

async function read(send, url, headers) {
  const response = await send(url, { headers, redirect: 'error', signal: AbortSignal.timeout(12000) });
  if (!response.ok) {
    const { hostname, pathname } = new URL(url);
    throw new Error('Stats source returned HTTP ' + response.status + ' at ' + hostname + pathname +
      ' (remaining: ' + response.headers.get('x-ratelimit-remaining') + ')');
  }
  return response;
}

async function leetcode(send, since, previous) {
  const headers = { 'User-Agent': 'JungSeong-Blog' };
  const json = async url => (await read(send, url, headers)).json();
  // GitHub's unauthenticated REST quota can be shared with other Workers.
  let sha;
  try {
    const ref = await json(github + '/git/ref/heads/main');
    sha = ref.object.sha;
  } catch {
    const feed = await read(send, 'https://github.com/' + repo + '/commits/main.atom', headers);
    sha = (await feed.text()).match(/Grit::Commit\/([0-9a-f]{40})<\/id>/)?.[1];
  }
  if (!sha) throw new Error('Missing commit');
  if (sha === previous?.sha) return previous;
  const { tree, truncated } = await json(github + '/git/trees/' + sha + '?recursive=1');
  if (truncated) throw new Error('Incomplete Git tree');

  // LeetHub writes to the root before the repository workflow moves each folder.
  const folders = new Map();
  for (const file of tree) {
    const match = /^((?:LeetCode\/TOP100\/)?((\d{4,})-[^/]+))\/[^/]+\.(?:cpp|py|java|js|ts|c|cs|rs|go|sql)$/.exec(file.path);
    if (match && file.type === 'blob') folders.set(Number(match[3]), { path: match[1], slug: match[2] });
  }
  if (!folders.size) throw new Error('No archived solutions found');
  const raw = 'https://raw.githubusercontent.com/' + repo + '/' + sha + '/';
  const { leetcode: stats } = await json(raw + 'stats.json');
  const levels = { easy: 0, medium: 0, hard: 0, unknown: 0 };
  const missing = [];
  for (const { path, slug } of folders.values()) {
    const level = stats.shas[slug]?.difficulty;
    if (Object.hasOwn(levels, level)) levels[level]++;
    else missing.push(path);
  }
  // Some older entries only have a difficulty in the repository's README.
  await Promise.all(missing.slice(0, 20).map(async path => {
    const text = await (await read(send, raw + path + '/README.md', headers)).text();
    const level = text.match(/<h3>(Easy|Medium|Hard)<\/h3>/i)?.[1].toLowerCase();
    if (level) levels[level]++;
  }));
  levels.unknown = folders.size - levels.easy - levels.medium - levels.hard;

  const days = {};
  for (let page = 1; page <= 20; page++) {
    const commits = await json(github + '/commits?sha=' + sha + '&since=' + since + 'T00:00:00%2B09:00&per_page=100&page=' + page);
    for (const { commit } of commits) {
      if (!/ - LeetHub\s*$/.test(commit.message)) continue;
      const date = kstDate(Date.parse(commit.author.date));
      days[date] = (days[date] || 0) + 1;
    }
    if (commits.length < 100) return { total: folders.size, levels, days, sha };
  }
  throw new Error('Incomplete LeetHub history');
}

async function solved(env, send, from, to) {
  const handle = env.SOLVED_HANDLE || 'jungseong';
  const url = 'https://solved.ac/api/v4/users/' + encodeURIComponent(handle);
  const headers = { 'x-client-id': env.SOLVED_CLIENT_ID, 'x-client-secret': env.SOLVED_CLIENT_SECRET };
  const json = async path => (await read(send, url + path, headers)).json();
  const [profile, activity] = await Promise.all([json(''), json('/activity/days?from=' + from + '&to=' + to)]);
  const { tier, solvedCount, rating, currentStreak, maxStreak } = profile;
  if (profile.handle !== handle || ![solvedCount, rating, currentStreak, maxStreak].every(count) ||
      (tier !== null && (!count(tier) || tier > 31))) throw new Error('Invalid solved.ac profile');
  const days = {};
  for (const entry of activity.days) {
    if (!/^\d{4}-\d\d-\d\d$/.test(entry.day) || !count(entry.solvedCount)) throw new Error('Invalid activity');
    if (entry.solvedCount) days[entry.day] = entry.solvedCount;
  }
  return { handle, tier, total: solvedCount, rating, currentStreak, maxStreak, days };
}

export async function refreshStats(store, env, send = fetch, now = Date.now()) {
  const from = kstDate(now - 365 * day);
  const jobs = { leetcode: store.get('leetcode').then(previous => leetcode(send, from, previous || archive)) };
  if (env.SOLVED_CLIENT_ID && env.SOLVED_CLIENT_SECRET) jobs.solved = solved(env, send, from, kstDate(now));
  // Finish the other source even when one fails. Never overwrite good data with an error.
  const results = await Promise.allSettled(Object.entries(jobs).map(async ([name, job]) => {
    const data = await job;
    await store.put(name, { ...data, updated: new Date(now).toISOString() });
  }));
  const failure = results.find(r => r.status === 'rejected');
  if (failure) throw failure.reason;
}

export async function readStats(store, env, send = fetch) {
  let saved = await store.get(['leetcode', 'solved', 'lastAttempt']);
  // Seed the archive before the first cron. Never retry failed upstream calls on each page load.
  if (!saved.has('leetcode') && Date.now() - (saved.get('lastAttempt') || 0) >= day) {
    await store.put('lastAttempt', Date.now());
    await refreshStats(store, env, send).catch(error => console.error('Algorithm bootstrap:', error.message));
    saved = await store.get(['leetcode', 'solved']);
  }
  return { leetcode: saved.get('leetcode') || archive, solved: saved.get('solved') || null };
}

export async function publicStats(env) {
  const data = await env.ALGORITHM_STATS.getByName('daily').read();
  return Response.json(data, { headers: { 'Access-Control-Allow-Origin': '*' } });
}
