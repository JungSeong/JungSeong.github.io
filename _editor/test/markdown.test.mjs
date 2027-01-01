import assert from 'node:assert/strict';
import test from 'node:test';
import { render } from '../markdown.js';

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
