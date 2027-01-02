import MarkdownIt from 'markdown-it';
import katex from 'katex';
import texmath from 'markdown-it-texmath';
import hljs from 'highlight.js/lib/core';
import cpp from 'highlight.js/lib/languages/cpp';
import python from 'highlight.js/lib/languages/python';
import javascript from 'highlight.js/lib/languages/javascript';
import bash from 'highlight.js/lib/languages/bash';
import yaml from 'highlight.js/lib/languages/yaml';
import { parse, stringify } from 'yaml';

for (const [name, language] of Object.entries({ cpp, python, javascript, bash, yaml })) {
  hljs.registerLanguage(name, language);
}

// Leave raw HTML disabled. The preview also accepts local Markdown files.
const md = new MarkdownIt({
  highlight(code, language) {
    return hljs.getLanguage(language) ? hljs.highlight(code, { language }).value : '';
  }
}).use(texmath, { engine: katex, delimiters: 'dollars', katexOptions: { trust: false } });

// Only convert markers at the start of a Markdown list item, never in code.
md.core.ruler.after('inline', 'checklist', state => {
  state.tokens.forEach((item, i) => {
    if (item.type !== 'list_item_open' || state.tokens[i + 1]?.type !== 'paragraph_open') return;
    const inline = state.tokens[i + 2];
    const marker = /^\[([ xX])\](?:[ \t]+|$)/.exec(inline.content);
    const first = inline.children?.[0];
    if (!marker || first?.type !== 'text' || !first.content.startsWith(marker[0])) return;
    item.attrJoin('class', 'task-list-item');
    const box = new state.Token('task_checkbox', 'input', 0);
    box.attrSet('type', 'checkbox');
    box.attrSet('class', 'task-list-item-checkbox');
    box.attrSet('data-task-line', String(item.map[0] + 1));
    box.attrSet('aria-label', inline.content.slice(marker[0].length) || 'Task');
    if (marker[1] !== ' ') box.attrSet('checked', 'checked');
    first.content = first.content.slice(marker[0].length);
    inline.children.unshift(box);
  });
});

// Keep image data out of the editable text, but include it in the portable file.
function embedImages(draft) {
  return draft.source.replace(/(!\[[^\]\n]*\]\()(image-[\da-f]{8})\)/g,
    (match, start, ref) => draft.images[ref] ? start + draft.images[ref] + ')' : match);
}

export function render(draft) {
  return md.render(embedImages(draft));
}

export function readNote(text, filename, section) {
  const front = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const header = front.match(/^---\n([\s\S]*?)\n---(?:\n|$)/);
  const metadata = header ? parse(header[1]) || {} : {};
  const { title, title_ko, period, tags = [], section: saved, selected, ...extra } = metadata;
  const labels = Array.isArray(tags) ? tags.map(String) : String(tags).split(/\s+/);
  const legacy = labels.some(t => t === 'study' || t === 'tech') ? 'tech' : labels.includes('hobby') ? 'hobby' : 'posts';
  const images = {};
  const source = front.slice(header?.[0].length || 0).replace(/^\n/, '').replace(
    /(!\[[^\]\n]*\]\()(data:image\/(?:png|jpeg|gif|webp);base64,[\w+/=]+)\)/gi,
    (_, start, data) => {
      const ref = 'image-' + crypto.randomUUID().slice(0, 8);
      images[ref] = data;
      return start + ref + ')';
    });
  return {
    title: title || filename.replace(/^\d{4}-\d\d-\d\d-/, '').replace(/\.md$/i, ''),
    korean: title_ko || '',
    period: period || '',
    selected: selected === true,
    tags: labels,
    section: ['posts', 'tech', 'hobby'].includes(saved) ? saved : header ? legacy : section,
    source, images,
    filename,
    extra
  };
}

export function postFilename(title) {
  const slug = title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'note';
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
  return today + '-' + slug + '.md';
}

export function downloadNote(draft) {
  const metadata = { layout: 'post', ...draft.extra, section: draft.section, title: draft.title };
  if (draft.korean) metadata.title_ko = draft.korean;
  if (draft.period) metadata.period = draft.period;
  if (draft.section === 'posts' && draft.selected) metadata.selected = true;
  if (/\$[^$]+\$/.test(draft.source)) metadata.math = true;
  metadata.tags = draft.section === 'hobby' ? [...new Set(['hobby', ...draft.tags])] : draft.tags;
  const content = '---\n' + stringify(metadata) + '---\n\n' + embedImages(draft);
  const link = document.createElement('a');
  link.download = /^\d{4}-\d\d-\d\d-.+\.md$/i.test(draft.filename) ? draft.filename : postFilename(draft.title);
  link.href = URL.createObjectURL(new Blob([content], { type: 'text/markdown;charset=utf-8' }));
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
