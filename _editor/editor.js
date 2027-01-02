import { EditorView, keymap } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { syntaxHighlighting, HighlightStyle } from '@codemirror/language';
import { tags } from '@lezer/highlight';
import { markdown } from '@codemirror/lang-markdown';
import { createStore, del, get, set, values } from 'idb-keyval';
import { render, readNote, downloadNote } from './markdown';
import { setupPublishing } from './publishing';

const byId = id => document.getElementById(id);
const localize = (en, ko) => document.documentElement.lang === 'ko' ? ko : en;
const section = byId('section');
const title = byId('title');
const period = byId('period');
const selected = byId('selected-post');
const tagInput = byId('tag-input');
const drafts = byId('drafts');
const status = byId('save-status');
const store = createStore('tokyo-editor', 'drafts');
const highlighting = HighlightStyle.define([
  { tag: tags.heading, color: 'var(--accent)', fontWeight: 'bold' },
  { tag: tags.strong, fontWeight: 'bold' },
  { tag: tags.emphasis, fontStyle: 'italic' },
  { tag: [tags.url, tags.monospace, tags.link], color: 'var(--done)' },
  { tag: [tags.meta, tags.processingInstruction], color: 'var(--gold)' }
]);
let draft, editor, timer, publisher, revision = 0, privateDirty = false, savingPrivate = false;

function preview() {
  byId('preview-title').textContent = title.value;
  document.querySelector('#preview .post-period span').textContent = period.value.trim();
  byId('rendered').innerHTML = render(snapshot());
}

function changed() {
  revision++;
  privateDirty = !!draft.private;
  status.textContent = privateDirty ? localize('Unsaved', '저장 필요') : localize('Saving…', '저장 중…');
  clearTimeout(timer);
  timer = privateDirty ? null : setTimeout(save, 500);
  byId('template').hidden = section.value !== 'tech';
  selected.parentElement.hidden = section.value !== 'posts';
  preview();
}

function snapshot() {
  return { ...draft, title: title.value.trim(), period: period.value.trim(), section: section.value,
    selected: section.value === 'posts' && selected.checked,
    source: editor.state.doc.toString(), pending: tagInput.value, updated: Date.now() };
}

function addOption(note) {
  const label = note.section + ' / ' + (note.title || note.korean || localize('Untitled', '제목 없음'));
  const option = note.private ? new Option('🔒 ' + label, 'private:' + note.id) : new Option(label, note.id);
  drafts.querySelector('[value="' + option.value + '"]')?.remove();
  drafts.insertBefore(option, drafts.options[1] || null);
}

async function save() {
  if (savingPrivate) return false;
  if (draft.private) return !privateDirty || confirm(localize('Discard unsaved private changes?', '저장하지 않은 비밀글 변경 내용을 버릴까요?'));
  clearTimeout(timer);
  timer = null;
  const current = revision;
  const note = snapshot();
  if (!note.title && !note.period && !note.source && !note.tags.length && !note.pending && !drafts.value) {
    status.textContent = '';
    return true;
  }
  try {
    await set(note.id, note, store);
    if (draft.id === note.id && revision === current) {
      addOption(note);
      drafts.value = note.id;
      // Reload the saved draft instead of fetching the original post again.
      if (publisher && location.search && new URLSearchParams(location.search).has('edit')) {
        window.history.replaceState(null, '', location.pathname);
      }
      status.textContent = localize('Saved locally', '이 기기에 저장됨');
    }
    return true;
  } catch {
    status.textContent = localize('Save failed. Download a copy.', '저장 실패 · 파일로 내려받으세요.');
    return false;
  }
}

async function removeLocalDraft(id = draft.id) {
  await del(id, store);
  drafts.querySelector('[value="' + id + '"]')?.remove();
}

async function savePrivateDraft() {
  if (savingPrivate || document.querySelector('.composer').inert || byId('post-settings').open) return;
  const { title, period, tags, selected, source, section, images, pending, remote, privateDraft } = snapshot();
  if (!title && !source && !period && !pending && !tags.length && !privateDraft) return;
  const current = revision;
  savingPrivate = true;
  byId('save').disabled = byId('publish').disabled = byId('remove-post').disabled = byId('private-post').disabled = true;
  status.textContent = localize('Saving…', '저장 중…');
  try {
    const note = { private: true, title, period, tags, selected, source, section, images, pending, remote, originalName: draft.originalName };
    const path = '/api/private-drafts' + (privateDraft ? '/' + privateDraft.id : '');
    draft.privateDraft = await publisher.api(path, privateDraft ? 'PUT' : 'POST', { note, version: privateDraft?.version });
    if (!privateDraft && !remote) await removeLocalDraft();
    addOption({ ...note, id: draft.privateDraft.id });
    drafts.value = 'private:' + draft.privateDraft.id;
    privateDirty = revision !== current;
    status.textContent = privateDirty ? localize('Unsaved', '저장 필요') : localize('Private draft saved', '비밀글 임시 저장 완료');
  } catch (error) {
    status.textContent = localize('Draft not saved. ', '임시 저장 실패 · ') + error.message;
  } finally {
    savingPrivate = false;
    byId('save').disabled = byId('publish').disabled = byId('remove-post').disabled = false;
    byId('private-post').disabled = false;
  }
}

async function privateSaved(remote) {
  const firstSave = !draft.remote && !draft.privateDraft;
  draft.remote = remote;
  delete draft.privateDraft;
  drafts.value = '';
  privateDirty = false;
  publisher.show(remote, true);
  status.textContent = '';
  // A draft may have been autosaved locally before the author chose Private.
  if (firstSave) await removeLocalDraft();
}

function displayTags() {
  byId('draft-tags').replaceChildren(...draft.tags.map(tag => {
    const button = document.createElement('button');
    button.textContent = '#' + tag + ' ×';
    button.onclick = () => {
      draft.tags = draft.tags.filter(t => t !== tag);
      displayTags();
      changed();
    };
    return button;
  }));
}

function rememberTag(tag) {
  if (![...byId('known-tags').options].some(o => o.value === tag)) byId('known-tags').append(new Option(tag, tag));
}

function commitTags() {
  if (!tagInput.value.trim()) return;
  for (const tag of tagInput.value.split(',').map(t => t.trim().replace(/^#/, '')).filter(Boolean)) {
    if (!draft.tags.includes(tag)) draft.tags.push(tag);
    rememberTag(tag);
  }
  tagInput.value = '';
  displayTags();
  changed();
}

function load(note) {
  clearTimeout(timer);
  timer = null;
  privateDirty = false;
  draft = { id: crypto.randomUUID(), section: section.value === 'hobby' ? 'posts' : section.value, tags: [], images: {}, ...note };
  publisher?.show(draft.remote, !!draft.private);
  draft.tags.forEach(rememberTag);
  section.value = draft.section;
  selected.checked = !!draft.selected;
  selected.parentElement.hidden = section.value !== 'posts';
  drafts.value = draft.privateDraft ? 'private:' + draft.privateDraft.id : note?.id || '';
  title.value = draft.title || draft.korean || '';
  period.value = draft.period || '';
  tagInput.value = draft.pending || '';
  byId('template').hidden = draft.section !== 'tech';
  status.textContent = note?.id || draft.privateDraft ? localize('Draft restored', '초안 복구됨') : '';
  displayTags();
  // Start a separate undo history for each draft.
  editor?.destroy();
  editor = new EditorView({
    parent: byId('source'),
    doc: draft.source || '',
    extensions: [
      markdown(), history(), keymap.of([...defaultKeymap, ...historyKeymap]),
      syntaxHighlighting(highlighting), EditorView.lineWrapping,
      EditorView.contentAttributes.of({ 'aria-label': 'Markdown' }),
      EditorView.updateListener.of(update => { if (update.docChanged) changed(); })
    ]
  });
  preview();
}

function insert(before, after = '', placeholder = '') {
  const { from, to } = editor.state.selection.main;
  const text = editor.state.sliceDoc(from, to) || placeholder;
  const anchor = from + before.length;
  editor.dispatch({ changes: { from, to, insert: before + text + after },
    selection: { anchor, head: anchor + text.length }, scrollIntoView: true });
  editor.focus();
}

const formats = {
  heading: ['\n## ', '', 'Heading'], bold: ['**', '**', 'text'], italic: ['*', '*', 'text'],
  quote: ['\n> ', '', 'Quote'], link: ['[', '](https://)', 'Link'],
  code: ['\n~~~python\n', '\n~~~\n', 'print("Hello")'],
  table: ['\n| A | B |\n| --- | --- |\n| 1 | 2 |\n'], math: ['\n$$\n', '\n$$\n', 'E = mc^2']
};
for (const button of document.querySelectorAll('[data-format]')) {
  button.onclick = () => insert(...formats[button.dataset.format]);
}
byId('checklist').onclick = () => {
  const { doc, selection } = editor.state;
  const { from, to } = selection.main;
  const start = doc.lineAt(from).from;
  const end = doc.lineAt(to > from ? to - 1 : to).to;
  const lines = doc.sliceString(start, end).split('\n');
  const text = lines.map(line => {
    if (lines.length > 1 && !line.trim()) return line;
    if (/^\s*(?:[-*+]|\d+[.)])\s+\[[ xX]\](?:\s|$)/.test(line)) return line;
    return line.replace(/^(\s*)(?:(?:[-*+]|\d+[.)])\s+)?/, '$1- [ ] ');
  }).join('\n');
  editor.dispatch({ changes: { from: start, to: end, insert: text },
    selection: { anchor: start + text.length }, scrollIntoView: true });
  editor.focus();
};
byId('rendered').addEventListener('change', event => {
  const box = event.target.closest('input[data-task-line]');
  if (!box) return;
  const line = editor.state.doc.line(Number(box.dataset.taskLine));
  const marker = line.text.match(/^[\s>]*(?:[-*+]|\d+[.)])\s+\[[ xX]\]/);
  if (!marker) return;
  const from = line.from + marker[0].length - 2;
  editor.dispatch({ changes: { from, to: from + 1, insert: box.checked ? 'x' : ' ' } });
  byId('rendered').querySelector('[data-task-line="' + box.dataset.taskLine + '"]')?.focus({ preventScroll: true });
});
byId('template').onclick = () => {
  const headings = localize(['Overview', 'Problem', 'Method', 'Limitations', 'Case study', 'References'],
    ['개요', '문제', '방법', '한계', '적용 사례', '참고문헌']);
  const end = editor.state.doc.length;
  editor.dispatch({ changes: { from: end, insert: (end ? '\n\n' : '') + headings.map(h => '## ' + h + '\n\n').join('') } });
  editor.focus();
};

function addImage(file) {
  if (!file || !/^image\/(jpeg|png|gif|webp)$/.test(file.type)) return;
  const reader = new FileReader();
  const current = draft;
  reader.onload = () => {
    if (draft !== current) return;
    const ref = 'image-' + crypto.randomUUID().slice(0, 8);
    draft.images[ref] = reader.result;
    insert('![', '](' + ref + ')', 'Image');
  };
  reader.readAsDataURL(file);
}
byId('image').onclick = () => byId('local-image').click();
byId('local-image').onchange = e => { addImage(e.target.files[0]); e.target.value = ''; };
byId('source').addEventListener('paste', event => {
  if (event.clipboardData.files.length) {
    event.preventDefault();
    addImage(event.clipboardData.files[0]);
  }
}, true);

for (const input of [section, title, period, tagInput]) input.oninput = changed;
selected.onchange = () => {
  if (!selected.closest('dialog')) changed();
};
title.onkeydown = event => {
  if (event.key !== 'Enter' || event.isComposing || event.keyCode === 229) return;
  event.preventDefault();
  editor.focus();
  editor.dispatch({ scrollIntoView: true });
};
tagInput.onkeydown = event => {
  if (event.isComposing || !['Enter', ','].includes(event.key)) return;
  event.preventDefault();
  commitTags();
};
tagInput.onchange = commitTags;
byId('save').onclick = () => {
  commitTags();
  if (draft.private) savePrivateDraft();
  else save();
};
byId('download').onclick = () => {
  commitTags();
  if (!title.value.trim()) { title.focus(); title.reportValidity(); return; }
  downloadNote(snapshot());
  save();
};
byId('new').onclick = async () => { if (await save()) load(); };
drafts.onchange = async () => {
  const id = drafts.value;
  drafts.value = draft.privateDraft ? 'private:' + draft.privateDraft.id : draft.id;
  if (!id || !await save()) return;
  if (!id.startsWith('private:')) return load(await get(id, store));
  const panel = document.querySelector('.composer');
  panel.inert = true;
  try {
    const result = await publisher.api('/api/private-drafts/' + id.slice(8));
    load({ ...result.note, private: true, privateDraft: { id: result.id, version: result.version } });
  } catch (error) {
    status.textContent = error.message;
  } finally {
    panel.inert = false;
  }
};
byId('open').onclick = () => byId('local-file').click();
byId('local-file').onchange = async event => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file || !(await save())) return;
  try {
    load(readNote(await file.text(), file.name, section.value));
    changed();
  } catch {
    status.textContent = localize('Check the Markdown file and YAML header.', 'Markdown 파일과 YAML 머리말을 확인하세요.');
  }
};
window.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
    event.preventDefault();
    byId('save').click();
  }
});
window.addEventListener('languagechange', () => {
  preview();
  if (draft.private) status.textContent = privateDirty ? localize('Unsaved', '저장 필요') :
    draft.privateDraft ? localize('Private draft saved', '비밀글 임시 저장 완료') : '';
  else if (timer) status.textContent = localize('Saving…', '저장 중…');
  else if (drafts.value) status.textContent = localize('Saved locally', '이 기기에 저장됨');
});
document.addEventListener('visibilitychange', () => { if (document.hidden && timer) save(); });

async function start() {
  const requested = location.hash.slice(1);
  const params = new URLSearchParams(location.search);
  const post = publisher && params.get('edit');
  const privatePost = publisher && params.get('private');
  if (['posts', 'tech'].includes(requested)) section.value = requested;
  load();
  if (privatePost) publisher.editPrivate(privatePost, requested === 'settings');
  else if (post) publisher.editPublic(post, requested === 'settings');
  try {
    const notes = (await values(store)).sort((a, b) => a.updated - b.updated);
    for (const note of notes) {
      addOption(note);
      note.tags.forEach(rememberTag);
    }
    const latest = notes.filter(note => !requested || note.section === requested).pop();
    if (!post && !privatePost && latest && !revision) load(latest);
  } catch {
    status.textContent = localize('Local storage unavailable. Download a copy.', '저장소를 사용할 수 없습니다. 파일로 내려받으세요.');
  }
}
if (byId('publisher')) {
  publisher = setupPublishing({ snapshot, save, commitTags, load, localize, privateSaved, removeLocalDraft });
  publisher.api('/api/private-drafts').then(notes => {
    for (const note of notes.reverse()) addOption({ ...note, private: true });
  }).catch(error => { status.textContent = error.message; });
  setInterval(() => { if (privateDirty) savePrivateDraft(); }, 120000);
  byId('private-post').onchange = event => {
    // Keep the original storage mode until a visibility change is confirmed.
    if (draft.remote || draft.privateDraft) {
      publisher.visibilityChanged();
      return;
    }
    if (!event.target.checked && privateDirty && !confirm(localize(
      'Switch to a regular draft? It will be saved in this browser.',
      '일반 초안으로 바꿀까요? 이 브라우저에 자동 저장됩니다.'))) {
      event.target.checked = true;
      return;
    }
    draft.private = event.target.checked;
    publisher.show(draft.remote, draft.private);
    changed();
  };
  window.addEventListener('beforeunload', event => {
    if (privateDirty) {
      event.preventDefault();
      event.returnValue = true;
    }
  });
}
start();
