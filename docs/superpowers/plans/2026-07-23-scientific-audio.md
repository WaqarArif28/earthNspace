# Scientific Audio and Sonification Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add accessible, procedural scientific sonification for simulation motion and actions, and include that audio in recorded sessions.

**Architecture:** A focused `audio.js` module will own the Web Audio graph and consume the simulation's existing custom events. Pure mapping functions in `audio-mapping.js` will convert physics values into bounded audio parameters. The recorder will optionally merge a cloned simulation-audio track with the existing canvas video stream.

**Tech Stack:** Browser Web Audio API, MediaStream/MediaRecorder, vanilla ES modules, Node.js built-in test runner, static HTML/CSS, Three.js.

## Global Constraints

- Sound is educational sonification, not a claim that sound travels through space.
- Generate all audio in the browser; add no audio files, licenses, packages, or microphone access.
- Sound starts only after explicit user interaction.
- All continuous values must be clamped and smoothly ramped.
- Audio failure must never stop the simulation, lesson, explanation, or silent recording.
- Preserve the current physics calculations and static-site deployment model.

---

## File map

- Create `audio-mapping.js`: pure value clamping, snapshot-to-audio mapping, and cue throttling.
- Create `audio.js`: Web Audio graph, UI state, event consumption, action cues, and recording output.
- Create `tests/audio.test.js`: unit tests for bounded sonification parameters and throttling.
- Modify `index.html`: accessible sound controls, sonification explanation trigger, and compact styling.
- Modify `lesson.js`: information-popover copy for scientific sonification.
- Modify `main.js`: initialize audio before the recorder and pass the recording stream provider.
- Modify `recorder.js`: safely merge optional audio with canvas video and emit record cues.
- Modify `tests/recorder.test.js`: audio-track merge and silent fallback tests.
- Modify `tests/structure.test.js`: static integration assertions for controls, module wiring, and production assets.
- Modify `scripts/build-sites.mjs`: include both audio modules in the production source bundle.
- Modify `README.md`: explain sound controls, sonification, and audio recording.

### Task 1: Pure physics-to-audio mapping

**Files:**
- Create: `audio-mapping.js`
- Create: `tests/audio.test.js`

**Interfaces:**
- Produces: `clamp(value, min, max, fallback): number`
- Produces: `mapSnapshotToAudio(snapshot, playing): AudioParameters`
- Produces: `shouldPlayCue(lastPlayedAt, now, minimumGapMs): boolean`
- `AudioParameters` has numeric `earthPulseHz`, `earthToneHz`, `earthGain`, `movementGain`, `movementFilterHz`, and `hoverGain`.

- [ ] **Step 1: Write failing mapping tests**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mapSnapshotToAudio,
  shouldPlayCue,
} from '../audio-mapping.js';

test('sonification parameters stay in safe audible ranges', () => {
  const result = mapSnapshotToAudio({
    spinMultiplier: 4,
    objectSpeedMps: 100_000,
    altitudeM: 100_000_000,
    mode: 'hover',
  }, true);
  assert.ok(result.earthPulseHz >= 0.45 && result.earthPulseHz <= 2.1);
  assert.ok(result.earthToneHz >= 45 && result.earthToneHz <= 82);
  assert.ok(result.earthGain >= 0 && result.earthGain <= 0.045);
  assert.ok(result.movementGain >= 0 && result.movementGain <= 0.055);
  assert.ok(result.movementFilterHz >= 280 && result.movementFilterHz <= 1450);
  assert.ok(result.hoverGain >= 0 && result.hoverGain <= 0.026);
});

test('paused simulation fades motion voices but preserves valid frequencies', () => {
  const result = mapSnapshotToAudio({
    spinMultiplier: 1,
    objectSpeedMps: 381,
    altitudeM: 0,
    mode: 'inertia',
  }, false);
  assert.equal(result.earthGain, 0);
  assert.equal(result.movementGain, 0);
  assert.equal(result.hoverGain, 0);
  assert.ok(Number.isFinite(result.earthToneHz));
  assert.ok(Number.isFinite(result.movementFilterHz));
});

test('hover texture is absent in the physical inertia mode', () => {
  const result = mapSnapshotToAudio({
    spinMultiplier: 1,
    objectSpeedMps: 381,
    altitudeM: 0,
    mode: 'inertia',
  }, true);
  assert.equal(result.hoverGain, 0);
});

test('cue throttling rejects rapid repeats', () => {
  assert.equal(shouldPlayCue(1000, 1040, 80), false);
  assert.equal(shouldPlayCue(1000, 1080, 80), true);
});
```

- [ ] **Step 2: Run the tests and verify failure**

Run: `node --test tests/audio.test.js`

Expected: FAIL because `audio-mapping.js` does not exist.

- [ ] **Step 3: Implement bounded mapping helpers**

```js
export function clamp(value, min, max, fallback = min) {
  const numeric = Number(value);
  return Number.isFinite(numeric)
    ? Math.min(max, Math.max(min, numeric))
    : fallback;
}

function normalize(value, min, max) {
  return (clamp(value, min, max, min) - min) / (max - min);
}

export function mapSnapshotToAudio(snapshot = {}, playing = true) {
  const spin = normalize(snapshot.spinMultiplier, 0.1, 4);
  const speed = normalize(snapshot.objectSpeedMps, 0, 2000);
  const altitude = normalize(snapshot.altitudeM, 0, 31_890_685);
  const active = Boolean(playing);
  return {
    earthPulseHz: 0.45 + spin * 1.65,
    earthToneHz: 45 + spin * 37,
    earthGain: active ? 0.018 + spin * 0.027 : 0,
    movementGain: active ? speed * 0.055 : 0,
    movementFilterHz: 280 + altitude * 1170,
    hoverGain:
      active && snapshot.mode === 'hover' ? 0.026 : 0,
  };
}

export function shouldPlayCue(lastPlayedAt, now, minimumGapMs) {
  return Number(now) - Number(lastPlayedAt) >= Number(minimumGapMs);
}
```

- [ ] **Step 4: Run the focused tests**

Run: `node --test tests/audio.test.js`

Expected: 4 tests pass.

- [ ] **Step 5: Commit the mapping layer**

```bash
git add audio-mapping.js tests/audio.test.js
git commit -m "feat: map simulation physics to safe audio values"
```

### Task 2: Procedural audio engine and accessible controls

**Files:**
- Create: `audio.js`
- Modify: `index.html`
- Modify: `lesson.js`
- Modify: `tests/audio.test.js`
- Modify: `tests/structure.test.js`

**Interfaces:**
- Consumes: `mapSnapshotToAudio(snapshot, playing)` and `shouldPlayCue(...)`.
- Produces: `initAudio({ root, target }): { enable, toggleMute, setVolume, getRecordingStream, isEnabled }`.
- `getRecordingStream(): MediaStream | null` returns the engine destination stream only after successful initialization.

- [ ] **Step 1: Add failing UI and cue-policy tests**

Add to `tests/audio.test.js`:

```js
import { cueForAction } from '../audio-mapping.js';

test('actions map to restrained named cue families', () => {
  assert.deepEqual(cueForAction('mode', 'hover'), {
    name: 'hover',
    minimumGapMs: 120,
  });
  assert.deepEqual(cueForAction('parameter', { name: 'spinMultiplier' }), {
    name: 'parameter',
    minimumGapMs: 70,
  });
  assert.deepEqual(cueForAction('relaunch', true), {
    name: 'launch',
    minimumGapMs: 250,
  });
});
```

Add to `tests/structure.test.js`:

```js
const lessonSource = await readFile(
  new URL('../lesson.js', import.meta.url),
  'utf8',
);

test('sound controls and scientific explanation are present', () => {
  assert.match(html, /id="audio-toggle"/);
  assert.match(html, /id="audio-volume"/);
  assert.match(html, /data-info="audio"/);
  assert.match(lessonSource, /sound does not travel through a vacuum/i);
});
```

Change the existing information-button count assertion from nine to ten.

- [ ] **Step 2: Run the focused tests and verify failure**

Run: `node --test tests/audio.test.js tests/structure.test.js`

Expected: FAIL because `cueForAction`, the controls, and audio explanation are missing.

- [ ] **Step 3: Add cue mapping**

Add to `audio-mapping.js`:

```js
export function cueForAction(type, value) {
  const entries = {
    mode: {
      name: value === 'hover' ? 'hover' : 'inertia',
      minimumGapMs: 120,
    },
    parameter: { name: 'parameter', minimumGapMs: 70 },
    view: { name: 'click', minimumGapMs: 90 },
    trail: { name: 'click', minimumGapMs: 90 },
    radii: { name: 'click', minimumGapMs: 90 },
    play: {
      name: value ? 'play' : 'pause',
      minimumGapMs: 120,
    },
    relaunch: { name: 'launch', minimumGapMs: 250 },
    record: {
      name: value === 'start' ? 'record-start' : 'record-stop',
      minimumGapMs: 250,
    },
    lesson: {
      name: value === 'open' ? 'lesson-open' : 'lesson-close',
      minimumGapMs: 160,
    },
  };
  return entries[type] ?? { name: 'click', minimumGapMs: 100 };
}
```

- [ ] **Step 4: Add sound controls and explanatory copy**

Add a compact sound section before “Record this session” in `index.html`:

```html
<section class="section audio-card">
  <div class="row">
    <span class="label-with-info">
      <span>Scientific sound</span>
      <button type="button" class="info-btn" data-info="audio"
        aria-label="About scientific sonification" aria-expanded="false">i</button>
    </span>
    <span class="val" id="audio-status" aria-live="polite">Off</span>
  </div>
  <button type="button" class="btn" id="audio-toggle"
    aria-pressed="false">Enable sound</button>
  <div class="row audio-volume-row">
    <label for="audio-volume">Volume</label>
    <span class="val" id="audio-volume-value">60%</span>
  </div>
  <input type="range" id="audio-volume" min="0" max="100"
    step="1" value="60" disabled>
</section>
```

Add `INFO_CONTENT.audio` in `lesson.js`:

```js
audio: {
  title: 'Scientific sonification',
  body:
    'These generated tones turn speed, altitude, and mode changes into sound. Sound does not travel through a vacuum; the audio is an educational display of otherwise silent data.',
},
```

- [ ] **Step 5: Implement the Web Audio graph**

Create `audio.js` with:

```js
import {
  cueForAction,
  mapSnapshotToAudio,
  shouldPlayCue,
} from './audio-mapping.js';

export function initAudio({ root = document, target = window } = {}) {
  const toggle = root.getElementById('audio-toggle');
  const volume = root.getElementById('audio-volume');
  const volumeValue = root.getElementById('audio-volume-value');
  const status = root.getElementById('audio-status');
  let context = null;
  let master = null;
  let recordingDestination = null;
  let enabled = false;
  let muted = false;
  let playing = true;
  let lastCueAt = -Infinity;
  const voices = {
    earthCarrier: null,
    earthPulse: null,
    earthGain: null,
    movementFilter: null,
    movementGain: null,
    hoverGain: null,
    effects: null,
  };

  function smooth(param, value, seconds = 0.12) {
    if (!context || !param) return;
    const safeValue = Number.isFinite(value) ? value : 0;
    param.cancelScheduledValues(context.currentTime);
    param.setTargetAtTime(safeValue, context.currentTime, seconds);
  }

  function createNoiseBuffer(seconds = 2) {
    const buffer = context.createBuffer(
      1,
      context.sampleRate * seconds,
      context.sampleRate,
    );
    const channel = buffer.getChannelData(0);
    for (let index = 0; index < channel.length; index += 1) {
      channel[index] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  function buildGraph() {
    master = context.createGain();
    const ambient = context.createGain();
    const effects = context.createGain();
    master.gain.value = 0;
    ambient.gain.value = 1;
    effects.gain.value = 0.7;
    ambient.connect(master);
    effects.connect(master);
    master.connect(context.destination);
    recordingDestination = context.createMediaStreamDestination();
    master.connect(recordingDestination);

    const earthCarrier = context.createOscillator();
    const earthFilter = context.createBiquadFilter();
    const earthGain = context.createGain();
    const earthPulse = context.createOscillator();
    const pulseDepth = context.createGain();
    earthCarrier.type = 'sine';
    earthCarrier.frequency.value = 45;
    earthFilter.type = 'lowpass';
    earthFilter.frequency.value = 150;
    earthGain.gain.value = 0;
    earthPulse.type = 'sine';
    earthPulse.frequency.value = 0.45;
    pulseDepth.gain.value = 0.006;
    earthCarrier.connect(earthFilter).connect(earthGain).connect(ambient);
    earthPulse.connect(pulseDepth).connect(earthGain.gain);

    const movementSource = context.createBufferSource();
    const movementFilter = context.createBiquadFilter();
    const movementGain = context.createGain();
    movementSource.buffer = createNoiseBuffer();
    movementSource.loop = true;
    movementFilter.type = 'bandpass';
    movementFilter.Q.value = 1.3;
    movementFilter.frequency.value = 280;
    movementGain.gain.value = 0;
    movementSource
      .connect(movementFilter)
      .connect(movementGain)
      .connect(ambient);

    const hoverOne = context.createOscillator();
    const hoverTwo = context.createOscillator();
    const hoverGain = context.createGain();
    hoverOne.type = 'sine';
    hoverTwo.type = 'sine';
    hoverOne.frequency.value = 109;
    hoverTwo.frequency.value = 112;
    hoverGain.gain.value = 0;
    hoverOne.connect(hoverGain);
    hoverTwo.connect(hoverGain);
    hoverGain.connect(ambient);

    for (const source of [
      earthCarrier,
      earthPulse,
      movementSource,
      hoverOne,
      hoverTwo,
    ]) {
      source.start();
    }

    Object.assign(voices, {
      earthCarrier,
      earthPulse,
      earthGain,
      movementFilter,
      movementGain,
      hoverGain,
      effects,
    });
  }

  function playTone(frequency, delay, duration, level = 0.025) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const startsAt = context.currentTime + delay;
    const endsAt = startsAt + duration;
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(frequency, startsAt);
    gain.gain.setValueAtTime(0.0001, startsAt);
    gain.gain.exponentialRampToValueAtTime(level, startsAt + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, endsAt);
    oscillator.connect(gain).connect(voices.effects);
    oscillator.start(startsAt);
    oscillator.stop(endsAt + 0.02);
  }

  function playCue(name) {
    if (!context || !voices.effects) return;
    const cues = {
      hover: [[185, 0, 0.18], [196, 0.05, 0.22]],
      inertia: [[196, 0, 0.12], [247, 0.07, 0.18]],
      parameter: [[620, 0, 0.045, 0.012]],
      click: [[430, 0, 0.07, 0.014]],
      play: [[330, 0, 0.1], [440, 0.08, 0.14]],
      pause: [[440, 0, 0.1], [330, 0.08, 0.14]],
      launch: [[164, 0, 0.12], [247, 0.1, 0.15], [370, 0.2, 0.2]],
      'lesson-open': [[392, 0, 0.12], [523, 0.08, 0.16]],
      'lesson-close': [[523, 0, 0.1], [392, 0.07, 0.14]],
      lesson: [[494, 0, 0.08], [587, 0.06, 0.12]],
      'record-start': [[294, 0, 0.09], [294, 0.13, 0.09]],
      'record-stop': [[294, 0, 0.16]],
    };
    for (const [frequency, delay, duration, level] of
      cues[name] ?? cues.click) {
      playTone(frequency, delay, duration, level);
    }
  }

  async function enable() {
    if (enabled) return true;
    const AudioContextClass =
      target.AudioContext ?? target.webkitAudioContext;
    if (typeof AudioContextClass !== 'function') {
      status.textContent = 'Unavailable';
      toggle.disabled = true;
      return false;
    }
    try {
      context = new AudioContextClass();
      buildGraph();
      await context.resume();
      enabled = true;
      muted = false;
      volume.disabled = false;
      setVolume(volume.value);
      toggle.textContent = 'Mute sound';
      toggle.setAttribute('aria-pressed', 'true');
      status.textContent = 'On';
      playCue('play');
      return true;
    } catch {
      enabled = false;
      status.textContent = 'Unavailable';
      toggle.disabled = true;
      volume.disabled = true;
      return false;
    }
  }

  async function toggleMute() {
    if (!enabled) {
      await enable();
      return;
    }
    muted = !muted;
    smooth(master.gain, muted ? 0 : Number(volume.value) / 100, 0.05);
    toggle.textContent = muted ? 'Unmute sound' : 'Mute sound';
    toggle.setAttribute('aria-pressed', String(!muted));
    status.textContent = muted ? 'Muted' : 'On';
  }

  function setVolume(next) {
    const percent = Math.min(100, Math.max(0, Number(next) || 0));
    volumeValue.textContent = `${Math.round(percent)}%`;
    if (master && !muted) smooth(master.gain, percent / 100, 0.05);
  }

  target.addEventListener('simulation:update', event => {
    if (!enabled) return;
    const values = mapSnapshotToAudio(event.detail, playing);
    smooth(voices.earthPulse.frequency, values.earthPulseHz);
    smooth(voices.earthCarrier.frequency, values.earthToneHz);
    smooth(voices.earthGain.gain, values.earthGain);
    smooth(voices.movementGain.gain, values.movementGain);
    smooth(voices.movementFilter.frequency, values.movementFilterHz);
    smooth(voices.hoverGain.gain, values.hoverGain);
  });
  target.addEventListener('simulation:action', event => {
    const detail = event.detail ?? {};
    if (detail.type === 'play') playing = Boolean(detail.value);
    if (!enabled) return;
    const cue = cueForAction(detail.type, detail.value);
    const now = target.performance?.now?.() ?? Date.now();
    if (shouldPlayCue(lastCueAt, now, cue.minimumGapMs)) {
      lastCueAt = now;
      playCue(cue.name);
    }
  });
  target.addEventListener('lesson:stage', () => {
    if (enabled) playCue('lesson');
  });
  root.addEventListener('visibilitychange', () => {
    if (master) {
      smooth(
        master.gain,
        root.hidden || muted ? 0 : Number(volume.value) / 100,
      );
    }
  });

  toggle.addEventListener('click', toggleMute);
  volume.addEventListener('input', event => setVolume(event.target.value));

  return {
    enable,
    toggleMute,
    setVolume,
    getRecordingStream: () => recordingDestination?.stream ?? null,
    isEnabled: () => enabled && !muted,
  };
}
```

In `lesson.js`, add and call:

```js
function emitLessonAction(value) {
  target.dispatchEvent(new CustomEvent('simulation:action', {
    detail: { type: 'lesson', value, at: Date.now() },
  }));
}

function open() {
  panel.classList.add('open');
  panel.setAttribute('aria-hidden', 'false');
  root.body.classList.add('lesson-visible');
  render();
  closeButton.focus();
  emitLessonAction('open');
}

function close() {
  panel.classList.remove('open');
  panel.setAttribute('aria-hidden', 'true');
  root.body.classList.remove('lesson-visible');
  openButton.focus();
  emitLessonAction('close');
}
```

Continue using `lesson:stage` for previous/next navigation so a single
navigation action never triggers two cues.

- [ ] **Step 6: Run focused tests**

Run: `node --test tests/audio.test.js tests/structure.test.js`

Expected: all focused tests pass.

- [ ] **Step 7: Commit the audio engine and controls**

```bash
git add audio.js audio-mapping.js index.html lesson.js tests/audio.test.js tests/structure.test.js
git commit -m "feat: add scientific simulation sonification"
```

### Task 3: Record the generated audio with session video

**Files:**
- Modify: `recorder.js`
- Modify: `tests/recorder.test.js`

**Interfaces:**
- Produces: `mergeRecordingStreams(videoStream, audioStream, MediaStreamClass): MediaStream`
- `initRecorder` consumes optional `getAudioStream: () => MediaStream | null`.
- The merged stream owns cloned audio tracks so stopping a recording does not break the persistent audio engine.

- [ ] **Step 1: Write failing stream-merge tests**

Add to `tests/recorder.test.js`:

```js
import { mergeRecordingStreams } from '../recorder.js';

test('recording stream combines video with a cloned simulation-audio track', () => {
  const cloned = { kind: 'audio', id: 'audio-clone' };
  const audioTrack = { kind: 'audio', clone: () => cloned };
  const videoTrack = { kind: 'video', id: 'canvas' };
  class FakeMediaStream {
    constructor(tracks) { this.tracks = tracks; }
  }
  const merged = mergeRecordingStreams(
    { getVideoTracks: () => [videoTrack] },
    { getAudioTracks: () => [audioTrack] },
    FakeMediaStream,
  );
  assert.deepEqual(merged.tracks, [videoTrack, cloned]);
});

test('recording stream remains video-only when audio is unavailable', () => {
  const videoTrack = { kind: 'video', id: 'canvas' };
  class FakeMediaStream {
    constructor(tracks) { this.tracks = tracks; }
  }
  const merged = mergeRecordingStreams(
    { getVideoTracks: () => [videoTrack] },
    null,
    FakeMediaStream,
  );
  assert.deepEqual(merged.tracks, [videoTrack]);
});
```

- [ ] **Step 2: Run the focused test and verify failure**

Run: `node --test tests/recorder.test.js`

Expected: FAIL because `mergeRecordingStreams` is not exported.

- [ ] **Step 3: Implement stream merging and record cues**

Add to `recorder.js`:

```js
export function mergeRecordingStreams(
  videoStream,
  audioStream,
  MediaStreamClass = globalThis.MediaStream,
) {
  const videoTracks = videoStream?.getVideoTracks?.() ?? [];
  const audioTracks = (audioStream?.getAudioTracks?.() ?? [])
    .map(track => typeof track.clone === 'function' ? track.clone() : track);
  return new MediaStreamClass([...videoTracks, ...audioTracks]);
}
```

Extend `initRecorder`:

```js
export function initRecorder({
  canvas,
  getAudioStream = () => null,
  root = document,
  target = window,
} = {}) {
  // ...
  const canvasStream = canvas.captureStream(30);
  captureStream = mergeRecordingStreams(
    canvasStream,
    getAudioStream(),
    target.MediaStream,
  );
```

Dispatch `simulation:action` with `{ type: 'record', value: 'start' }` after a
successful start and `{ type: 'record', value: 'stop' }` when stopping. Include
`at: Date.now()` to match existing action events.

- [ ] **Step 4: Run recorder and full unit tests**

Run: `node --test tests/recorder.test.js && npm test`

Expected: recorder tests and the full suite pass.

- [ ] **Step 5: Commit recording integration**

```bash
git add recorder.js tests/recorder.test.js
git commit -m "feat: include simulation audio in recordings"
```

### Task 4: Application wiring, documentation, and production build

**Files:**
- Modify: `main.js`
- Modify: `tests/structure.test.js`
- Modify: `README.md`
- Modify: `scripts/build-sites.mjs`

**Interfaces:**
- Consumes: `initAudio()` from `audio.js`.
- Passes: `audio.getRecordingStream` into `initRecorder`.

- [ ] **Step 1: Add failing module-wiring assertion**

Add to `tests/structure.test.js`:

```js
const mainSource = await readFile(
  new URL('../main.js', import.meta.url),
  'utf8',
);
const buildSource = await readFile(
  new URL('../scripts/build-sites.mjs', import.meta.url),
  'utf8',
);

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
});
```

- [ ] **Step 2: Run the structural test and verify failure**

Run: `node --test tests/structure.test.js`

Expected: FAIL because `main.js` does not initialize audio.

- [ ] **Step 3: Wire initialization in `main.js`**

```js
import { initAudio } from './audio.js';
// existing imports...

const audio = initAudio();
initLesson();
initRecorder({
  canvas,
  getAudioStream: audio.getRecordingStream,
});
resetLaunch();
tick();
```

- [ ] **Step 4: Document behavior and scientific caveat**

First add `'audio.js'` and `'audio-mapping.js'` to the `assets` array in
`scripts/build-sites.mjs`.

Add a “Scientific sound” section to `README.md` stating:

```markdown
## Scientific sound

Select **Enable sound** to hear procedural sonification driven by Earth spin,
object speed, altitude, mode, and interface actions. The tones make silent data
audible; they do not represent sound traveling through space. The sound is
generated locally, uses no microphone, and is included in session video when
enabled.
```

- [ ] **Step 5: Run tests and build the deployable source**

Run: `npm test`

Expected: all tests pass.

Run: `npm run build:sites`

Expected: command exits 0 and `dist/client/audio.js` plus
`dist/client/audio-mapping.js` exist.

- [ ] **Step 6: Commit application integration**

```bash
git add main.js scripts/build-sites.mjs tests/structure.test.js README.md
git commit -m "feat: integrate and document scientific audio"
```

### Task 5: Browser verification and publishing

**Files:**
- Verify: `index.html`, `audio.js`, `main.js`, `recorder.js`
- Update through build: `dist/`
- Publish through existing Sites project in `.openai/hosting.json`

**Interfaces:**
- Consumes the completed static application and saved Sites project ID.
- Produces a verified production deployment URL.

- [ ] **Step 1: Start or reuse the local static server**

Run: `python -m http.server 8765`

Expected: the site is reachable at `http://127.0.0.1:8765/`.

- [ ] **Step 2: Verify sound controls in a real browser**

Confirm:

- The page starts silent and the rest of the simulation remains interactive.
- **Enable sound** starts low-level sonification without console errors.
- Volume and mute work and expose correct labels/pressed states.
- Spin, altitude, motion, pause, inertia/hover, views, guides, lesson steps,
  relaunch, and record actions produce distinct restrained responses.
- Slider cues are rate-limited and continuous tones change smoothly.
- The information icon states that space itself is silent.

- [ ] **Step 3: Verify recorded audio**

Record a short session with sound enabled, stop it, download the WebM, and
confirm that it has a video track and an audible generated-audio track. Repeat
with sound disabled and confirm recording and explanation downloads still work.

- [ ] **Step 4: Run final automated verification**

Run: `git diff --check && npm test && npm run build:sites && git status --short`

Expected: no whitespace errors, all tests pass, build exits 0, and the worktree
contains only intentional source changes or is clean after the final commit.

- [ ] **Step 5: Commit any verification-only corrections**

If browser verification required changes, repeat the relevant failing test,
minimal fix, focused test, and full test cycle, then commit only those files:

```bash
git add audio.js audio-mapping.js index.html lesson.js main.js recorder.js README.md scripts/build-sites.mjs tests/audio.test.js tests/recorder.test.js tests/structure.test.js
git commit -m "fix: polish scientific audio behavior"
```

- [ ] **Step 6: Publish through the existing Sites project**

Read `.openai/hosting.json`, push the exact final source state, save a new Sites
version for that commit, deploy the saved version, and inspect deployment status
until terminal.

Expected: production deployment succeeds and the returned URL opens the updated
audio-enabled site.
