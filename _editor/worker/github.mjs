import { parse, stringify } from 'yaml';

export const repo = 'JungSeong/JungSeong.github.io';
const branch = 'master';
const filenamePattern = /^\d{4}-\d{2}-\d{2}-[\p{L}\p{N}][\p{L}\p{N}._-]*\.md$/u;
const limits = { title: 240, period: 100, source: 600000 };
const privateLimit = 6 * 1024 * 1024;

export function check(ok, status = 400, message = 'Invalid post data') {
  if (!ok) throw Response.json({ error: message }, { status });
}

export function github(token, send) {
  return async (path, method = 'GET', payload) => {
    const response = await send('https://api.github.com' + (path === '/user' ? path : '/repos/' + repo + path), {
      method, redirect: 'error',
      headers: {
        Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json',
        'User-Agent': 'JungSeong-blog-admin', 'Content-Type': 'application/json'
      },
      body: payload && JSON.stringify(payload)
    });
    if (response.status === 401) check(false, 401, 'Sign in again');
    if (response.status === 403) check(false, 403, 'Check GitHub App permissions or API limits');
    if ([409, 422].includes(response.status)) check(false, 409, 'GitHub rejected the change. Reload the latest version before retrying.');
    check(response.ok, 502, 'GitHub request failed (' + response.status + ')');
    return response.json();
  };
}

function toBase64(value) {
  const bytes = new TextEncoder().encode(value);
  let raw = '';
  for (let i = 0; i < bytes.length; i += 8192) raw += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(raw);
}

export function validate(note, draft = false) {
  check(note && ['posts', 'tech', 'hobby'].includes(note.section));
  check(note.selected === undefined || typeof note.selected === 'boolean');
  for (const [key, length] of Object.entries(limits)) {
    check(typeof note[key] === 'string' && note[key].length <= length);
  }
  if (!draft) check(note.title.trim() && note.source.trim(), 400, 'Enter a title and body');
  check(Array.isArray(note.tags) && note.tags.length <= 60 &&
    note.tags.every(tag => typeof tag === 'string' && tag.trim() && tag.length <= 80));
  check(!/[{}<>]/.test(note.tags.join('')), 400, 'Invalid tag');
}

// Only upload referenced raster images. Their paths are chosen by the server.
function prepare(note, filename, existing) {
  validate(note);
  check(!/{[{%]/.test(note.source), 400, 'Liquid templates are not supported in posts');
  const images = new Map();
  const source = note.source.replace(/(!\[[^\]\n]*\]\()(image-[\da-f]{8})\)/g, (_, prefix, id) => {
    if (!images.has(id)) {
      const match = /^data:image\/(png|jpeg|webp|gif);base64,([a-zA-Z0-9+/]+={0,2})$/.exec(note.images?.[id]);
      check(match && match[2].length <= 7_000_000 && images.size < 20, 400, 'Invalid image or too many images');
      const [, ext, data] = match;
      const magic = { png: '\x89PNG\r\n\x1a\n', jpeg: '\xff\xd8\xff', webp: 'RIFF', gif: 'GIF8' };
      const header = atob(data.slice(0, 24));
      check(data.length % 4 === 0 && header.startsWith(magic[ext]) && (ext !== 'webp' || header.slice(8, 12) === 'WEBP'), 400, 'Invalid image');
      const path = 'assets/posts/' + filename.slice(0, -3) + '/' + crypto.randomUUID() + '.' + ext;
      images.set(id, { path, data });
    }
    return prefix + '/' + images.get(id).path + ')';
  });
  const metadata = { ...existing, layout: 'post', section: note.section, title: note.title, tags: note.tags };
  if (note.section === 'posts' && note.selected) metadata.selected = true;
  else delete metadata.selected;
  if (note.section === 'hobby') metadata.tags = [...new Set(['hobby', ...note.tags])];
  if (note.period) metadata.period = note.period;
  else delete metadata.period;
  if (/\$[^$]+\$/.test(source)) metadata.math = true;
  const content = '---\n' + stringify(metadata) + '---\n\n' + source;
  check(new TextEncoder().encode(content).length < 1000000, 413, 'Post is too large');
  return { content, images: [...images.values()] };
}

async function readPost(api, name, ref) {
  const file = await api('/contents/_posts/' + encodeURIComponent(name) + '?ref=' + ref);
  check(file.type === 'file' && file.encoding === 'base64', 422, 'Unsupported Markdown file');
  const bytes = Uint8Array.from(atob(file.content), c => c.charCodeAt(0));
  return { name, sha: file.sha, content: new TextDecoder().decode(bytes) };
}

// Only move editor-generated files referenced by the committed post in its own folder.
async function moveImages(api, head, name, note, tree) {
  const prefix = '/assets/posts/' + name.slice(0, -3) + '/';
  if (!note.source.includes(prefix)) return;
  const original = await readPost(api, name, head);
  const refs = new Map();
  let bytes = 0;
  for (const [, url] of note.source.matchAll(/!\[[^\]\n]*\]\((\/assets\/posts\/[^)\n]+)\)/g)) {
    if (refs.has(url) || !url.startsWith(prefix) || !original.content.includes('](' + url + ')')) continue;
    const match = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}\.(png|jpeg|webp|gif)$/.exec(url.slice(prefix.length));
    if (!match) continue;
    const path = url.slice(1);
    let file = await api('/contents/' + encodeURI(path) + '?ref=' + head);
    check(file.type === 'file', 422, 'Cannot import this attachment');
    bytes += file.size;
    check(bytes * 4 / 3 <= privateLimit, 413, 'Private post exceeds 6 MiB');
    if (file.encoding === 'none') file = await api('/git/blobs/' + file.sha);
    check(file.encoding === 'base64' && file.content, 422, 'Cannot read attachment');
    const ref = 'image-' + crypto.randomUUID().slice(0, 8);
    note.images[ref] = 'data:image/' + match[1] + ';base64,' + file.content.replace(/\s/g, '');
    refs.set(url, ref);
    tree.push({ path, mode: '100644', type: 'blob', sha: null });
  }
  note.source = note.source.replace(/(!\[[^\]\n]*\]\()([^)]+)\)/g,
    (full, start, url) => refs.has(url) ? start + refs.get(url) + ')' : full);
}

export async function posts(api, method, name, body, privateStore) {
  if (name) check(filenamePattern.test(name) && name.length <= 220, 400, 'Invalid post filename');
  if (method === 'GET' && name) return readPost(api, name, branch);
  const head = (await api('/git/ref/heads/' + branch)).object.sha;
  const base = await api('/git/commits/' + head);
  const root = await api('/git/trees/' + base.tree.sha);
  const folder = root.tree.find(entry => entry.path === '_posts');
  check(!root.truncated && (!folder || folder.type === 'tree'), 409, 'Cannot verify the posts directory');
  const listing = folder ? await api('/git/trees/' + folder.sha) : { tree: [] };
  check(!listing.truncated, 409, 'Incomplete post listing');
  const files = listing.tree.filter(entry => entry.mode === '100644' && filenamePattern.test(entry.path));
  if (method === 'GET') return files.map(({ path, sha }) => ({ name: path, sha })).sort((a, b) => b.name.localeCompare(a.name));
  check(name && body);
  const file = files.find(f => f.path === name);
  const create = method === 'POST';
  const remove = method === 'DELETE';
  check(create ? !listing.tree.some(f => f.path === name) : file && body.sha === file.sha,
    409, 'The post already exists or has changed. Reopen it before saving.');
  const path = '_posts/' + name;
  const tree = [];
  let post;
  let remote;
  if (privateStore) {
    const { title, period, section, tags, selected, source, images } = body.note;
    const note = { title, period, section, tags, selected, source, images: { ...images }, originalName: name, private: true };
    await moveImages(api, head, name, note, tree);
    check(new TextEncoder().encode(JSON.stringify(note)).length <= privateLimit, 413, 'Private post exceeds 6 MiB');
    remote = await privateStore.run('POST', null, { note });
    check(remote?.id && remote.version, 502, 'Private copy failed. Public post unchanged.');
  }
  if (!remove) {
    let metadata = {};
    if (!create) {
      const previous = await readPost(api, name, head);
      const header = previous.content.replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---(?:\n|$)/);
      if (header) metadata = parse(header[1]);
    }
    const { content, images } = prepare(body.note, name, metadata);
    const blob = async data => (await api('/git/blobs', 'POST', { content: data, encoding: 'base64' })).sha;
    post = { name, content, sha: await blob(toBase64(content)) };
    for (const image of images) {
      tree.push({ path: image.path, mode: '100644', type: 'blob', sha: await blob(image.data) });
    }
  }
  tree.push({ path, mode: '100644', type: 'blob', sha: post?.sha ?? null });
  try {
    const next = await api('/git/trees', 'POST', { base_tree: base.tree.sha, tree });
    const action = remove ? 'delete' : create ? 'publish' : 'update';
    const commit = await api('/git/commits', 'POST', {
      message: 'docs(blog): ' + action + ' ' + name, tree: next.sha, parents: [head]
    });
    // One fast-forward publishes the Markdown and all images together.
    await api('/git/refs/heads/' + branch, 'PATCH', { sha: commit.sha, force: false });
    return { commit: commit.sha, post, remote };
  } catch (error) {
    if (!remote) throw error;
    throw Response.json({ error: 'Private copy saved. Public removal unconfirmed. Check both copies before retrying.', remote },
      { status: error instanceof Response ? error.status : 502 });
  }
}
