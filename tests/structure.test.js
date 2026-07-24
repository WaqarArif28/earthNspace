import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const html = await readFile(
  new URL('../index.html', import.meta.url),
  'utf8',
);
const lessonSource = await readFile(
  new URL('../lesson.js', import.meta.url),
  'utf8',
);
const mainSource = await readFile(
  new URL('../main.js', import.meta.url),
  'utf8',
);
const buildSource = await readFile(
  new URL('../scripts/build-sites.mjs', import.meta.url),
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

test('powered flight controls and landing result are accessible', () => {
  for (const id of [
    'sl-longitude',
    'sl-launch-speed',
    'sl-throttle',
    'btn-ignite',
    'btn-land',
    'flight-status',
    'landing-result',
  ]) {
    assert.match(html, new RegExp(`id="${id}"`), `missing #${id}`);
  }
  assert.match(html, /aria-live="polite"/);
  assert.match(html, /data-info="launch-speed"/);
  assert.match(html, /data-info="throttle"/);
  assert.match(html, /data-info="landing-result"/);
});

test('all physics and audio terms have accessible information buttons', () => {
  const matches = html.match(/class="info-btn"/g) ?? [];
  assert.equal(matches.length, 17);
  assert.doesNotMatch(html, /class="info-btn"[^>]*aria-label=""/);
});

test('sound controls and scientific explanation are present', () => {
  assert.match(html, /id="audio-toggle"/);
  assert.match(html, /id="audio-volume"/);
  assert.match(html, /data-info="audio"/);
  assert.match(lessonSource, /sound does not travel through a vacuum/i);
});

test('main initializes audio and gives its stream to the recorder', () => {
  assert.match(mainSource, /import \{ initAudio \} from '.\/audio\.js'/);
  assert.match(mainSource, /const audio = initAudio\(\)/);
  assert.match(
    mainSource,
    /initRecorder\(\{\s*canvas,\s*getAudioStream: audio\.getRecordingStream,\s*\}\)/,
  );
});

test('production build includes both audio modules', () => {
  assert.match(buildSource, /'audio\.js'/);
  assert.match(buildSource, /'audio-mapping\.js'/);
  assert.match(buildSource, /'defaults\.js'/);
});

test('production build includes flight and geography modules', () => {
  assert.match(buildSource, /'flight\.js'/);
  assert.match(buildSource, /'geography\.js'/);
});

test('Real Earth defaults control explains its scientific scope', () => {
  assert.match(html, /id="btn-real-defaults"/);
  assert.match(html, /data-info="real-defaults"/);
  assert.match(
    lessonSource,
    /Latitude, longitude, launch speed, and throttle remain selected/i,
  );
});
