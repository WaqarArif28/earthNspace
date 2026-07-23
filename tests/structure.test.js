import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const html = await readFile(
  new URL('../index.html', import.meta.url),
  'utf8',
);

test('lesson, recording, popover, and summary shells exist', () => {
  for (const id of [
    'lesson-panel',
    'lesson-open',
    'lesson-close',
    'lesson-content',
    'lesson-prev',
    'lesson-next',
    'info-popover',
    'record-start',
    'record-stop',
    'record-status',
    'session-dialog',
  ]) {
    assert.match(html, new RegExp(`id="${id}"`), `missing #${id}`);
  }
});

test('mode and view choices use semantic buttons', () => {
  for (const id of [
    'btn-mode-inertia',
    'btn-mode-hover',
    'btn-view-orbit',
    'btn-view-top',
    'btn-view-side',
  ]) {
    assert.match(
      html,
      new RegExp(`<button[^>]+id="${id}"`),
      `${id} must be a button`,
    );
  }
});

test('all nine physics terms have accessible information buttons', () => {
  const matches = html.match(/class="info-btn"/g) ?? [];
  assert.equal(matches.length, 9);
  assert.doesNotMatch(html, /class="info-btn"[^>]*aria-label=""/);
});
