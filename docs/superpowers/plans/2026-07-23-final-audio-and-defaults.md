# Final Audio and Real Earth Defaults Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove the constant animation hiss, add sparse ancient-cosmic ascent sounds, and provide a scientifically honest Real Earth defaults control.

**Architecture:** Pure helpers will detect one-time ascent milestones and produce a default simulation state. The existing event-driven audio engine will keep its mechanical Earth and control cues, remove its noise source, and play brief horn swells at milestone crossings. The existing UI will gain one accessible defaults button without altering scenario-only latitude or altitude.

**Tech Stack:** Vanilla ES modules, Web Audio API, Three.js, static HTML/CSS, Node.js built-in tests, Sites hosting.

## Global Constraints

- Keep all existing control cues unchanged.
- Remove the looped filtered-noise movement voice.
- Keep the mechanical Earth pulse responsive to `spinMultiplier`.
- Trigger ascent sounds once at 15%, 35%, 60%, and 85% per launch.
- Reset milestone history on relaunch.
- Real Earth defaults set inertia mode, `1.0×` spin, playing state, and relaunch.
- Real Earth defaults preserve latitude, altitude, view, guides, recording, and sound settings.
- Add no audio files, dependencies, microphone access, or physics changes.

---

### Task 1: Ancient-cosmic milestone audio

**Files:**
- Modify: `audio-mapping.js`
- Modify: `audio.js`
- Modify: `main.js`
- Modify: `tests/audio.test.js`
- Modify: `tests/physics.test.js`

**Interfaces:**
- Produces: `getCrossedMilestones(previous, current, fired, milestones): number[]`
- Adds `ascentProgress: number` to `simulation:update` snapshots.

- [ ] **Step 1: Write failing tests**

```js
import { getCrossedMilestones } from '../audio-mapping.js';

test('ascent milestones fire only when crossed and not previously fired', () => {
  assert.deepEqual(
    getCrossedMilestones(0.1, 0.4, new Set([0.15])),
    [0.35],
  );
  assert.deepEqual(
    getCrossedMilestones(0.4, 0.9, new Set()),
    [0.6, 0.85],
  );
});

test('audio mapping has no continuous movement-noise parameters', () => {
  const result = mapSnapshotToAudio({
    spinMultiplier: 1,
    mode: 'inertia',
  }, true);
  assert.equal('movementGain' in result, false);
  assert.equal('movementFilterHz' in result, false);
});
```

Extend the snapshot test in `tests/physics.test.js`:

```js
assert.equal(snapshot.ascentProgress, 0.4);
```

- [ ] **Step 2: Verify the tests fail**

Run: `node --test tests/audio.test.js tests/physics.test.js`

Expected: FAIL because milestone detection is missing, movement-noise parameters
still exist, and the snapshot omits ascent progress.

- [ ] **Step 3: Implement pure milestone and snapshot data**

Add to `audio-mapping.js`:

```js
export const ASCENT_MILESTONES = [0.15, 0.35, 0.6, 0.85];

export function getCrossedMilestones(
  previous,
  current,
  fired = new Set(),
  milestones = ASCENT_MILESTONES,
) {
  const from = clamp(previous, 0, 1, 0);
  const to = clamp(current, 0, 1, 0);
  return milestones.filter(
    milestone =>
      milestone > from &&
      milestone <= to &&
      !fired.has(milestone),
  );
}
```

In `physics.js`, return:

```js
ascentProgress: clampFinite(input.ascentProgress, 0, 1, 0),
```

In `main.js`, pass:

```js
ascentProgress: state.ascentT,
```

- [ ] **Step 4: Replace continuous noise with milestone horns**

Remove the noise buffer, buffer source, movement filter, movement gain, and all
related smoothing from `audio.js`. Track:

```js
let previousAscentProgress = 0;
const firedMilestones = new Set();
```

Add:

```js
function playAscentHorn(milestone) {
  const index = ASCENT_MILESTONES.indexOf(milestone);
  const frequency = [73.42, 82.41, 98, 110][Math.max(0, index)];
  const oscillator = context.createOscillator();
  const overtone = context.createOscillator();
  const filter = context.createBiquadFilter();
  const gain = context.createGain();
  const startsAt = context.currentTime;
  const endsAt = startsAt + 0.85;
  oscillator.type = 'sawtooth';
  overtone.type = 'triangle';
  oscillator.frequency.value = frequency;
  overtone.frequency.value = frequency * 1.5;
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  filter.Q.value = 2.2;
  gain.gain.setValueAtTime(0.0001, startsAt);
  gain.gain.exponentialRampToValueAtTime(0.018, startsAt + 0.16);
  gain.gain.exponentialRampToValueAtTime(0.0001, endsAt);
  oscillator.connect(filter);
  overtone.connect(filter);
  filter.connect(gain).connect(voices.effects);
  oscillator.start(startsAt);
  overtone.start(startsAt);
  oscillator.stop(endsAt + 0.02);
  overtone.stop(endsAt + 0.02);
}
```

On `simulation:update`, call `getCrossedMilestones`, fire and record each
milestone, then update `previousAscentProgress`. On `relaunch` or `defaults`
actions, clear the set and reset progress to zero.

- [ ] **Step 5: Verify and commit**

Run: `node --test tests/audio.test.js tests/physics.test.js && npm test`

Expected: all tests pass and no test expects continuous movement noise.

```bash
git add audio-mapping.js audio.js physics.js main.js tests/audio.test.js tests/physics.test.js
git commit -m "feat: replace animation hiss with ascent milestone horns"
```

### Task 2: Real Earth defaults control

**Files:**
- Create: `defaults.js`
- Create: `tests/defaults.test.js`
- Modify: `index.html`
- Modify: `lesson.js`
- Modify: `main.js`
- Modify: `session.js`
- Modify: `scripts/build-sites.mjs`
- Modify: `tests/structure.test.js`
- Modify: `tests/session.test.js`

**Interfaces:**
- Produces: `getRealEarthDefaults(current): object`
- Exposes: `window.useRealEarthDefaults(): void`

- [ ] **Step 1: Write failing behavior and structure tests**

Create `tests/defaults.test.js`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { getRealEarthDefaults } from '../defaults.js';

test('real Earth defaults restore physical values and preserve scenario choices', () => {
  const result = getRealEarthDefaults({
    mode: 'hover',
    omegaMult: 4,
    playing: false,
    latDeg: -22,
    maxAltMult: 5,
    showTrail: false,
  });
  assert.equal(result.mode, 'inertia');
  assert.equal(result.omegaMult, 1);
  assert.equal(result.playing, true);
  assert.equal(result.latDeg, -22);
  assert.equal(result.maxAltMult, 5);
  assert.equal(result.showTrail, false);
});
```

Add to `tests/structure.test.js`:

```js
assert.match(html, /id="btn-real-defaults"/);
assert.match(html, /data-info="real-defaults"/);
assert.match(lessonSource, /latitude and altitude remain unchanged/i);
assert.match(buildSource, /'defaults\.js'/);
```

- [ ] **Step 2: Verify the tests fail**

Run: `node --test tests/defaults.test.js tests/structure.test.js`

Expected: FAIL because the helper, button, copy, and build asset are missing.

- [ ] **Step 3: Implement the pure default-state helper**

Create `defaults.js`:

```js
export function getRealEarthDefaults(current = {}) {
  return {
    ...current,
    mode: 'inertia',
    omegaMult: 1,
    playing: true,
  };
}
```

- [ ] **Step 4: Add the accessible control and explanation**

Add near the play/relaunch controls in `index.html`:

```html
<section class="section defaults-row">
  <button type="button" class="btn" id="btn-real-defaults"
    onclick="useRealEarthDefaults()">Real Earth defaults</button>
  <button type="button" class="info-btn" data-info="real-defaults"
    aria-label="About Real Earth defaults" aria-expanded="false">i</button>
</section>
```

Add to `INFO_CONTENT` in `lesson.js`:

```js
'real-defaults': {
  title: 'Real Earth defaults',
  body:
    'Restores inertia mode, Earth’s real 1.0× rotation rate in the equations, play, and relaunch. Latitude and altitude remain unchanged because they are scenario choices, not universal constants.',
},
```

- [ ] **Step 5: Wire state, UI, recording, and production build**

In `main.js`, import `getRealEarthDefaults` and implement:

```js
window.useRealEarthDefaults = () => {
  Object.assign(state, getRealEarthDefaults(state));
  document.getElementById('sl-omega').value = '1';
  document.getElementById('val-omega').textContent = '1.0×';
  document.getElementById('btn-play').textContent = 'Pause';
  document.getElementById('btn-mode-inertia').classList.add('active');
  document.getElementById('btn-mode-hover').classList.remove('active', 'mode-hover');
  document.getElementById('btn-mode-inertia').setAttribute('aria-pressed', 'true');
  document.getElementById('btn-mode-hover').setAttribute('aria-pressed', 'false');
  resetLaunch();
  emitAction('defaults', {
    mode: state.mode,
    spinMultiplier: state.omegaMult,
  });
};
```

Add `'defaults.js'` to `scripts/build-sites.mjs`. Add a `defaults` description
to `session.js`:

```js
if (event.type === 'defaults') {
  return `[${time}] Restored Real Earth defaults and relaunched.`;
}
```

- [ ] **Step 6: Verify and commit**

Run: `node --test tests/defaults.test.js tests/structure.test.js tests/session.test.js && npm test && npm run build:sites`

Expected: all tests pass and `dist/client/defaults.js` exists.

```bash
git add defaults.js tests/defaults.test.js index.html lesson.js main.js session.js scripts/build-sites.mjs tests/structure.test.js tests/session.test.js
git commit -m "feat: add real Earth defaults control"
```

### Task 3: Browser verification and publication

**Files:**
- Modify: `README.md`
- Verify: all application source and tests
- Publish: existing Sites project from `.openai/hosting.json`

- [ ] **Step 1: Document both final behaviors**

Update `README.md` to state that animation sound uses a mechanical Earth pulse
and sparse ascent horns with no continuous movement hiss. Document the Real
Earth defaults values and preserved scenario controls.

- [ ] **Step 2: Run final automated verification**

Run: `git diff --check && npm test && npm run build:sites && git status --short`

Expected: no whitespace errors, all tests pass, the build succeeds, and only
the intended README change remains before its commit.

- [ ] **Step 3: Commit documentation**

```bash
git add README.md
git commit -m "docs: explain final audio and defaults controls"
```

- [ ] **Step 4: Verify in a real browser**

Confirm sound has no constant hiss; Earth pulse follows spin; horns fire at
ascent milestones; controls retain their existing cues; relaunch re-arms horns;
and recording still completes. Change to hover, `4.0×`, paused, and a chosen
latitude/altitude; select **Real Earth defaults** and confirm inertia, `1.0×`,
playing, and relaunch while latitude and altitude remain unchanged.

- [ ] **Step 5: Publish**

Build the exact committed source state, push it to the existing Sites project,
save a new version, deploy that saved version, inspect terminal deployment
status, and open the production URL for a final smoke test.
