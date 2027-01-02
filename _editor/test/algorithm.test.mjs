import assert from 'node:assert/strict';
import test from 'node:test';
import { readStats, refreshStats } from '../worker/algorithm.mjs';
import { handle } from '../worker/router.mjs';

function environment() {
  const cache = new Map();
  const store = {
    get: async key => Array.isArray(key) ? new Map(cache) : cache.get(key),
    put: async (key, value) => cache.set(key, value)
  };
  const env = { SOLVED_CLIENT_ID: 'test-id', SOLVED_CLIENT_SECRET: 'test-secret',
    ALGORITHM_STATS: { getByName: () => ({ read: () => readStats(store, env, send) }) } };
  return { env, store };
}

const now = Date.parse('2027-01-02T21:00:00Z');
const request = new Request('https://worker.example/api/algorithm');
async function send(url, options) {
  const { hostname, pathname, searchParams } = new URL(url);
  if (hostname === 'solved.ac') {
    assert.equal(options.headers['x-client-secret'], 'test-secret');
    assert.equal(options.headers['x-client-id'], 'test-id');
    assert.equal(options.redirect, 'error');
    if (pathname.endsWith('/activity/days')) {
      assert.equal(searchParams.get('to'), '2027-01-03');
      return Response.json({ days: [{ day: '2027-01-03', solvedCount: 2, freezeUsed: false }] });
    }
    return Response.json({ handle: 'jungseong', rating: 900, tier: 10, currentStreak: 2,
      maxStreak: 5, solvedCount: 30, email: 'private' });
  }
  assert.equal(options.headers['x-client-secret'], undefined);
  if (pathname.endsWith('/heads/main')) return Response.json({ object: { sha: 'revision' } });
  if (pathname.endsWith('/trees/revision')) {
    const paths = ['LeetCode/TOP100/0001-test/a.py', '0001-test/b.cpp', '0100-example/a.java',
      '1111-no-code/README.md', '백준/2222-example/a.py'];
    return Response.json({ tree: paths.map(path => ({ path, type: 'blob' })) });
  }
  if (pathname.endsWith('/stats.json')) {
    return Response.json({ leetcode: { shas: { '0001-test': { difficulty: 'easy' } } } });
  }
  if (pathname.endsWith('/0100-example/README.md')) return new Response('<h3>Medium</h3>');
  assert.ok(pathname.endsWith('/commits'));
  assert.equal(searchParams.get('sha'), 'revision');
  return Response.json(['First - LeetHub', 'Second - LeetHub', 'Move folder'].map(message =>
    ({ commit: { message, author: { date: '2027-01-02T15:00:00Z' } } })));
}

test('daily stats deduplicate solutions and expose only aggregate data without login', async () => {
  const { env, store } = environment();
  await refreshStats(store, env, send, now);
  const response = await handle(request, env);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*');
  const { leetcode, solved } = await response.json();
  assert.equal(leetcode.total, 2);
  assert.deepEqual(leetcode.levels, { easy: 1, medium: 1, hard: 0, unknown: 0 });
  assert.deepEqual(leetcode.days, { '2027-01-03': 2 });
  assert.deepEqual(solved, { handle: 'jungseong', tier: 10, rating: 900, total: 30,
    currentStreak: 2, maxStreak: 5, days: { '2027-01-03': 2 }, updated: new Date(now).toISOString() });
  assert.equal((await handle(new Request(request, { method: 'POST' }), env)).status, 401);
});

test('a failed source retains its last success while the other still refreshes', async () => {
  const { env, store } = environment();
  await refreshStats(store, env, send, now);
  for (const [failed, other] of [['solved', 'leetcode'], ['leetcode', 'solved']]) {
    const before = await store.get(failed);
    const fail = (url, options) => url.startsWith('https://solved.ac/') === (failed === 'solved')
      ? new Response(null, { status: 503 }) : send(url, options);
    await assert.rejects(refreshStats(store, env, fail, now + 1000), /503/);
    assert.deepEqual(await store.get(failed), before);
    assert.equal((await store.get(other)).updated, new Date(now + 1000).toISOString());
  }
});

test('visitors cannot trigger repeated requests even when both sources are unavailable', async () => {
  const { env, store } = environment();
  let calls = 0;
  const fail = async () => { calls++; return new Response(null, { status: 503 }); };
  await readStats(store, env, fail);
  assert.ok(calls > 0);
  const initial = calls;
  const data = await readStats(store, env, fail);
  assert.ok(data.leetcode.total > 0);
  assert.equal(data.solved, null);
  assert.equal(calls, initial);
});

test('an unchanged head can be verified from the public commit feed', async () => {
  const { store } = environment();
  const sha = 'a'.repeat(40);
  await store.put('leetcode', { sha, total: 123 });
  const feed = async url => url.endsWith('/commits/main.atom')
    ? new Response('<entry><id>tag:github.com,2008:Grit::Commit/' + sha + '</id></entry>')
    : new Response(null, { status: 403 });
  await refreshStats(store, {}, feed, now);
  assert.equal((await store.get('leetcode')).updated, new Date(now).toISOString());
});
