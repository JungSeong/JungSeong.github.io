import assert from 'node:assert/strict';
import test from 'node:test';
import { readNote, render } from '../markdown.js';

test('SELECTED is a boolean independent of regular tags', () => {
  const note = readNote('---\nselected: true\ntags: [daily]\n---\nBody', 'post.md', 'posts');
  assert.equal(note.selected, true);
  assert.deepEqual(note.tags, ['daily']);
  assert.equal(note.extra.selected, undefined);
  assert.equal(readNote('---\ntags: [SELECTED]\n---\nExample', 'post.md', 'posts').selected, false);
});

test('checklists keep source line numbers, nested items and inline formatting', () => {
  const source = 'Intro\n\n- [ ] 할 일\n- [x] **완료**\n  - [X] Nested';
  const html = render({ source });
  assert.deepEqual([...html.matchAll(/data-task-line="(\d+)"/g)].map(match => match[1]), ['3', '4', '5']);
  assert.equal(html.match(/checked="checked"/g).length, 2);
  assert.match(html, /<strong>완료<\/strong>/);
});

test('plain text, code and escaped checklist markers stay literal', () => {
  const source = '[x] plain\n\n~~~\n- [ ] code\n~~~\n\n- \\[x] escaped\n- [x]no-space';
  assert.doesNotMatch(render({ source }), /<input/);
});
