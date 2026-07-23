# Guided Physics Lesson Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a six-stage live physics lesson, accessible information popovers, canvas video recording, and a downloadable session explanation to the existing Earth-inertia model.

**Architecture:** Keep Three.js scene ownership in `main.js`, move real-world educational calculations into pure `physics.js`, and expose a normalized simulation snapshot through a `simulation:update` event. `lesson.js` owns lesson and popover rendering, while `session.js` owns deterministic event logging and summary generation; `recorder.js` coordinates `MediaRecorder` with the session log.

**Tech Stack:** Static HTML/CSS, browser ES modules, Three.js 0.160.0 from the existing import map, Canvas Capture Stream, MediaRecorder, and Node.js 24 built-in test runner.

## Global Constraints

- The site remains static and has no build step or runtime package dependencies.
- Educational calculations use SI units internally and display a unit for every value.
- Visual spin rate and altitude are clearly labelled accelerated or scaled, not real-time or to scale.
- Hover mode is labelled hypothetical and powered.
- No microphone, camera, account, upload, external storage, or full-screen capture is used.
- Only one information popover can be open at a time and all information controls are keyboard accessible.
- Generated recordings and session downloads are never committed.

---

## File map

- `index.html`: semantic control markup, responsive lesson drawer, popovers, recording controls, summary dialog, and all styles.
- `main.js`: Three.js scene, simulation animation, normalized state snapshots, and semantic custom events.
- `physics.js`: pure SI calculation, validation, and formatting functions.
- `lesson.js`: six-stage lesson content, live substitutions, navigation, and information popovers.
- `session.js`: deterministic event normalization and plain-text session summary.
- `recorder.js`: browser video capture, recording state, event sampling, and downloads.
- `package.json`: dependency-free Node test command and ES-module mode.
- `tests/physics.test.js`: physics and formatting unit tests.
- `tests/session.test.js`: event-log and summary unit tests.
- `README.md`: updated controls, recording privacy, limitations, test, run, and publishing instructions.

---

### Task 1: Pure physics calculations and unit formatting

**Files:**
- Create: `package.json`
- Create: `physics.js`
- Create: `tests/physics.test.js`

**Interfaces:**
- Consumes: numeric latitude, altitude, Earth radius, angular velocity, object mass, and mode.
- Produces: `clampFinite(value, min, max, fallback)`, `tangentialSpeed(omega, radius, latitudeDeg)`, `gravityAtRadius(radius)`, `relativeLandingSpeed(surfaceSpeed, objectSpeed)`, `angularDriftDeg(earthAngle, objectAngle)`, `buildPhysicsSnapshot(input)`, `formatSpeed(mps)`, `formatDistance(m)`, and `formatAcceleration(mps2)`.

- [ ] **Step 1: Add ES-module test metadata**

```json
{
  "name": "earth-inertia-model",
  "private": true,
  "type": "module",
  "scripts": {
    "test": "node --test"
  }
}
```

- [ ] **Step 2: Write failing physics tests**

```js
// tests/physics.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EARTH_RADIUS_M,
  EARTH_OMEGA_RAD_S,
  angularDriftDeg,
  buildPhysicsSnapshot,
  formatAcceleration,
  formatDistance,
  formatSpeed,
  gravityAtRadius,
  tangentialSpeed,
} from '../physics.js';

test('equatorial surface speed is about 465 m/s', () => {
  assert.ok(Math.abs(tangentialSpeed(EARTH_OMEGA_RAD_S, EARTH_RADIUS_M, 0) - 465.1) < 0.5);
});

test('latitude reduces tangential speed and poles approach zero', () => {
  const equator = tangentialSpeed(EARTH_OMEGA_RAD_S, EARTH_RADIUS_M, 0);
  assert.ok(Math.abs(tangentialSpeed(EARTH_OMEGA_RAD_S, EARTH_RADIUS_M, 60) - equator / 2) < 0.5);
  assert.ok(tangentialSpeed(EARTH_OMEGA_RAD_S, EARTH_RADIUS_M, 90) < 1e-10);
});

test('gravity follows inverse square distance', () => {
  const surface = gravityAtRadius(EARTH_RADIUS_M);
  const doubleRadius = gravityAtRadius(EARTH_RADIUS_M * 2);
  assert.ok(Math.abs(doubleRadius - surface / 4) < 0.01);
});

test('drift wraps across a full turn', () => {
  assert.equal(angularDriftDeg(2 * Math.PI - 0.1, 0.1).toFixed(1), '11.5');
});

test('snapshot exposes live equation operands and safe values', () => {
  const result = buildPhysicsSnapshot({
    latitudeDeg: 35,
    altitudeM: 100_000,
    spinMultiplier: 1,
    earthAngleRad: 1,
    objectAngleRad: 0.8,
    mode: 'inertia',
  });
  assert.equal(result.mode, 'inertia');
  assert.ok(Number.isFinite(result.groundSpeedMps));
  assert.ok(Number.isFinite(result.syncSpeedMps));
  assert.ok(Number.isFinite(result.gravityMps2));
});

test('formatters include understandable units', () => {
  assert.equal(formatSpeed(465.1), '465.1 m/s (1,674 km/h)');
  assert.equal(formatDistance(100_000), '100 km');
  assert.equal(formatAcceleration(9.80665), '9.81 m/s²');
});
```

- [ ] **Step 3: Run tests and confirm the missing-module failure**

Run: `npm test`

Expected: FAIL because `physics.js` does not exist.

- [ ] **Step 4: Implement the pure calculation module**

```js
export const EARTH_RADIUS_M = 6_371_000;
export const EARTH_OMEGA_RAD_S = 7.2921159e-5;
export const EARTH_MASS_KG = 5.9722e24;
export const G = 6.67430e-11;

export function clampFinite(value, min, max, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

export function tangentialSpeed(omega, radius, latitudeDeg) {
  const safeOmega = clampFinite(omega, 0, 1, 0);
  const safeRadius = clampFinite(radius, 1, Number.MAX_SAFE_INTEGER, EARTH_RADIUS_M);
  const latitude = clampFinite(latitudeDeg, -90, 90, 0) * Math.PI / 180;
  return safeOmega * safeRadius * Math.cos(latitude);
}

export function gravityAtRadius(radius) {
  const safeRadius = clampFinite(radius, 1, Number.MAX_SAFE_INTEGER, EARTH_RADIUS_M);
  return G * EARTH_MASS_KG / (safeRadius * safeRadius);
}

export function relativeLandingSpeed(surfaceSpeed, objectSpeed) {
  return Math.abs(Number(surfaceSpeed) - Number(objectSpeed));
}

export function angularDriftDeg(earthAngle, objectAngle) {
  const full = Math.PI * 2;
  let delta = Math.abs((Number(earthAngle) - Number(objectAngle)) % full);
  if (delta > Math.PI) delta = full - delta;
  return delta * 180 / Math.PI;
}

export function formatSpeed(mps) {
  const safe = clampFinite(mps, 0, Number.MAX_SAFE_INTEGER, 0);
  return `${safe.toLocaleString('en-US', { maximumFractionDigits: 1 })} m/s (${Math.round(safe * 3.6).toLocaleString('en-US')} km/h)`;
}

export function formatDistance(m) {
  const safe = clampFinite(m, 0, Number.MAX_SAFE_INTEGER, 0);
  return safe >= 1000 ? `${(safe / 1000).toLocaleString('en-US', { maximumFractionDigits: 1 })} km` : `${Math.round(safe)} m`;
}

export function formatAcceleration(mps2) {
  return `${clampFinite(mps2, 0, Number.MAX_SAFE_INTEGER, 0).toFixed(2)} m/s²`;
}

export function buildPhysicsSnapshot(input) {
  const latitudeDeg = clampFinite(input.latitudeDeg, -90, 90, 0);
  const altitudeM = clampFinite(input.altitudeM, 0, EARTH_RADIUS_M * 10, 0);
  const spinMultiplier = clampFinite(input.spinMultiplier, 0.1, 4, 1);
  const omega = EARTH_OMEGA_RAD_S * spinMultiplier;
  const radius = EARTH_RADIUS_M + altitudeM;
  const groundSpeedMps = tangentialSpeed(omega, EARTH_RADIUS_M, latitudeDeg);
  const syncSpeedMps = tangentialSpeed(omega, radius, latitudeDeg);
  const objectSpeedMps = input.mode === 'hover' ? 0 : groundSpeedMps;
  return {
    mode: input.mode === 'hover' ? 'hover' : 'inertia',
    latitudeDeg,
    altitudeM,
    radiusM: radius,
    spinMultiplier,
    omegaRadS: omega,
    groundSpeedMps,
    syncSpeedMps,
    objectSpeedMps,
    landingRelativeSpeedMps: relativeLandingSpeed(groundSpeedMps, objectSpeedMps),
    gravityMps2: gravityAtRadius(radius),
    driftDeg: angularDriftDeg(input.earthAngleRad, input.objectAngleRad),
  };
}
```

- [ ] **Step 5: Run tests and commit**

Run: `npm test`

Expected: 6 passing tests.

```bash
git add package.json physics.js tests/physics.test.js
git commit -m "feat: add educational physics calculations"
```

---

### Task 2: Normalized simulation state and accurate readouts

**Files:**
- Modify: `main.js:1-358`
- Test: `tests/physics.test.js`

**Interfaces:**
- Consumes: `buildPhysicsSnapshot()` from `physics.js`.
- Produces: `simulation:update` events with `{ detail: PhysicsSnapshot }` at no more than 10 Hz and `simulation:action` events for mode, parameter, pause, view, and relaunch actions.

- [ ] **Step 1: Extend the snapshot test for retained launch velocity**

Add assertions that inertia mode retains `groundSpeedMps`, hover mode has
`objectSpeedMps === 0`, and hover mode reports the ground speed as relative
landing speed.

- [ ] **Step 2: Run the focused test before integration**

Run: `node --test tests/physics.test.js`

Expected: PASS; this establishes the pure interface used by `main.js`.

- [ ] **Step 3: Integrate the calculation module and custom events**

Import `EARTH_RADIUS_M`, `buildPhysicsSnapshot`, `formatSpeed`, and
`formatDistance`. Convert visual altitude to real altitude with:

```js
const altitudeM = state.ascentT * (state.maxAltMult - 1) * EARTH_RADIUS_M;
const physics = buildPhysicsSnapshot({
  latitudeDeg: state.latDeg,
  altitudeM,
  spinMultiplier: state.omegaMult,
  earthAngleRad: launchWorldAngle,
  objectAngleRad: objectAngle,
  mode: state.mode,
});
```

Replace `u/s` readouts with formatted SI values, add altitude and gravity
readouts, and dispatch:

```js
window.dispatchEvent(new CustomEvent('simulation:update', { detail: physics }));
window.dispatchEvent(new CustomEvent('simulation:action', {
  detail: { type, value, at: Date.now() },
}));
```

Throttle `simulation:update` to one dispatch per 100 ms while keeping the
Three.js render loop at animation-frame speed.

- [ ] **Step 4: Validate syntax and tests**

Run: `node --check main.js && npm test`

Expected: syntax check succeeds and all physics tests pass.

- [ ] **Step 5: Commit**

```bash
git add main.js tests/physics.test.js
git commit -m "feat: expose live simulation physics state"
```

---

### Task 3: Accessible information controls and responsive lesson shell

**Files:**
- Modify: `index.html:10-204`

**Interfaces:**
- Consumes: existing global simulation handlers during this intermediate task.
- Produces: `[data-info]` buttons, `#lesson-panel`, `#lesson-open`, `#lesson-close`, `#lesson-content`, `#lesson-prev`, `#lesson-next`, `#record-start`, `#record-stop`, `#record-status`, and `#session-dialog`.

- [ ] **Step 1: Replace non-semantic toggle divs with buttons**

Use `<button type="button" class="toggle-btn">` for mode and view controls.
Add `aria-pressed` updates in the existing handlers and explicit `<label
for="...">` associations for each range input.

- [ ] **Step 2: Add reusable information buttons**

Place this control beside each term listed in the design:

```html
<button type="button" class="info-btn" data-info="spin-rate"
  aria-label="About Earth's spin rate" aria-expanded="false">i</button>
```

Add one viewport-constrained popover:

```html
<div id="info-popover" class="info-popover" role="dialog"
  aria-live="polite" hidden></div>
```

- [ ] **Step 3: Add the lesson and recording shells**

Add a desktop side drawer and mobile mutually exclusive drawer controls.
Include six-step progress text, equation, definitions, substitution, result,
interpretation, previous/next buttons, recording timer, stop control, support
message, and a native `<dialog>` for the generated session explanation.

- [ ] **Step 4: Add responsive and focus-visible styles**

Keep the current right HUD at 308 px, give the lesson drawer a 380 px maximum
width, prevent popovers from exceeding `min(320px, calc(100vw - 32px))`, and
at `max-width: 900px` show only one drawer at a time. Add visible `:focus-visible`
outlines and text-plus-dot recording state.

- [ ] **Step 5: Run static structure checks and commit**

Run:

```powershell
$html = Get-Content -Raw index.html
@('lesson-panel','info-popover','record-start','record-stop','session-dialog') |
  ForEach-Object { if ($html -notmatch "id=`"$_`"") { throw "Missing $_" } }
```

Expected: no output and exit code 0.

```bash
git add index.html
git commit -m "feat: add lesson and recording interface"
```

---

### Task 4: Six-stage live lesson and information popovers

**Files:**
- Create: `lesson.js`
- Modify: `main.js`
- Modify: `index.html`

**Interfaces:**
- Consumes: `simulation:update` and `simulation:action` events plus formatter functions from `physics.js`.
- Produces: `lesson:stage` events with `{ index, title, at }`, updated lesson DOM, and accessible popover behavior.

- [ ] **Step 1: Define exact lesson content**

Create six stage objects with `title`, `claim`, `formula`, `definitions`,
`substitution(snapshot)`, `result(snapshot)`, and `interpretation(snapshot)`.
Use the approved sequence: inherited speed, inertia, altitude geometry,
gravity beyond the atmosphere, powered hover, and landing-speed matching.

- [ ] **Step 2: Render equations from the latest snapshot**

Implement:

```js
export function initLesson({ root = document, target = window } = {}) {
  let currentStage = 0;
  let latest = null;
  const render = () => renderStage(root, currentStage, latest);
  target.addEventListener('simulation:update', event => {
    latest = event.detail;
    render();
  });
  return { open, close, next, previous, render };
}
```

Render formula, symbol definitions, substituted values, calculated result,
units, and interpretation as separate semantic blocks.

- [ ] **Step 3: Implement one-at-a-time popovers**

Use a fixed dictionary for mode, spin rate, latitude, altitude, ground speed,
object speed, drift, trajectory, and radii. On activation, update
`aria-expanded`, position the popover inside the viewport, and close it on
Escape, outside click, or a second activation.

- [ ] **Step 4: Initialize the lesson from `main.js`**

Import `initLesson`, call it after DOM initialization, and remove any remaining
inline lesson behavior. Dispatch `lesson:stage` whenever navigation changes.

- [ ] **Step 5: Validate and commit**

Run: `node --check lesson.js && node --check main.js && npm test`

Expected: all syntax checks and unit tests pass.

```bash
git add lesson.js main.js index.html
git commit -m "feat: add guided live physics lesson"
```

---

### Task 5: Deterministic session log and explanation

**Files:**
- Create: `session.js`
- Create: `tests/session.test.js`

**Interfaces:**
- Consumes: action, lesson-stage, and sampled physics events.
- Produces: `createSession(startedAt)`, `appendSessionEvent(session, event)`, `summarizeSession(session)`, and `downloadText(filename, text)`.

- [ ] **Step 1: Write failing session-summary tests**

```js
// tests/session.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { appendSessionEvent, createSession, summarizeSession } from '../session.js';

test('summary explains setup, actions, maximum drift, and conclusion', () => {
  const session = createSession(1000);
  appendSessionEvent(session, { at: 1100, type: 'snapshot', data: {
    mode: 'inertia', latitudeDeg: 35, altitudeM: 0,
    groundSpeedMps: 381, objectSpeedMps: 381, driftDeg: 0,
  }});
  appendSessionEvent(session, { at: 2000, type: 'mode', value: 'hover' });
  appendSessionEvent(session, { at: 3000, type: 'snapshot', data: {
    mode: 'hover', latitudeDeg: 35, altitudeM: 100000,
    groundSpeedMps: 381, objectSpeedMps: 0, driftDeg: 12.5,
  }});
  const text = summarizeSession(session);
  assert.match(text, /Launch latitude: 35°/);
  assert.match(text, /Mode changed to powered hover/);
  assert.match(text, /Largest drift: 12.5°/);
  assert.match(text, /sideways speed must be matched before landing/i);
});
```

- [ ] **Step 2: Run tests and confirm the missing-module failure**

Run: `node --test tests/session.test.js`

Expected: FAIL because `session.js` does not exist.

- [ ] **Step 3: Implement logging and summary generation**

Normalize event timestamps relative to `startedAt`, retain all meaningful
actions, sample snapshots at most once per second, calculate maximum drift,
and generate sections named Setup, What you changed, Physics observed, and
Conclusion. Use `Blob`, `URL.createObjectURL`, and a temporary anchor only
inside `downloadText`.

- [ ] **Step 4: Run all tests and commit**

Run: `npm test`

Expected: physics and session tests pass.

```bash
git add session.js tests/session.test.js
git commit -m "feat: generate recorded session explanations"
```

---

### Task 6: Canvas video recording and coordinated session capture

**Files:**
- Create: `recorder.js`
- Modify: `main.js`
- Modify: `index.html`

**Interfaces:**
- Consumes: the `#scene` canvas, `simulation:update`, `simulation:action`, and `lesson:stage` events.
- Produces: a downloadable `.webm`, a session-summary dialog, and a downloadable `.txt`.

- [ ] **Step 1: Implement capability detection and state machine**

Use states `idle`, `recording`, `stopping`, `complete`, and `unsupported`.
Enable video only when both `canvas.captureStream` and `MediaRecorder` exist;
session logging remains enabled if video is unsupported.

- [ ] **Step 2: Implement start and stop**

Start with:

```js
const stream = canvas.captureStream(30);
const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
  ? 'video/webm;codecs=vp9'
  : 'video/webm';
const mediaRecorder = new MediaRecorder(stream, { mimeType });
```

Collect non-empty data chunks, update elapsed time from the recording start,
stop all capture tracks after `onstop`, and create the WebM download URL only
after a successful stop.

- [ ] **Step 3: Coordinate the event log**

On start, create one session and subscribe to action and lesson events. Sample
physics snapshots once per second. On stop, unsubscribe, summarize the session,
populate the dialog, and enable separate Video and Explanation downloads.

- [ ] **Step 4: Handle errors and page unload**

If MediaRecorder construction or start fails, show the exact friendly message
`Video capture is unavailable, but the physics session will still be explained.`
Revoke replaced object URLs and stop active tracks on `beforeunload`.

- [ ] **Step 5: Integrate and validate**

Import and initialize `initRecorder({ canvas, root: document, target: window })`
from `main.js`.

Run: `node --check recorder.js && node --check main.js && npm test`

Expected: syntax checks succeed and all tests pass.

- [ ] **Step 6: Commit**

```bash
git add recorder.js main.js index.html
git commit -m "feat: record simulation video and explanations"
```

---

### Task 7: Documentation, privacy exclusions, and full verification

**Files:**
- Modify: `README.md`
- Create: `.gitignore`
- Modify: `index.html`
- Modify: `main.js`
- Modify: lesson/recording files only if verification finds a scoped defect

**Interfaces:**
- Consumes: all completed features.
- Produces: documented run/test/publish workflow and a verified static site ready for public hosting.

- [ ] **Step 1: Add privacy-safe exclusions**

```gitignore
*.webm
earth-inertia-session-*.txt
.DS_Store
Thumbs.db
```

- [ ] **Step 2: Update README**

Document the six stages, every information icon category, live SI equations,
record/stop/download flow, canvas-only capture, no microphone/camera/upload,
unsupported-browser fallback, `npm test`, local server command, and GitHub
Pages publishing.

- [ ] **Step 3: Run automated verification**

Run:

```powershell
npm test
node --check main.js
node --check physics.js
node --check lesson.js
node --check session.js
node --check recorder.js
```

Expected: all tests pass and every syntax check exits 0.

- [ ] **Step 4: Run local HTTP smoke checks**

Run:

```powershell
$base = 'http://127.0.0.1:8765'
@('/', '/main.js', '/physics.js', '/lesson.js', '/session.js', '/recorder.js') |
  ForEach-Object {
    $response = Invoke-WebRequest -UseBasicParsing "$base$_"
    if ($response.StatusCode -ne 200) { throw "$_ failed" }
  }
```

Expected: no output and exit code 0.

- [ ] **Step 5: Perform browser verification**

Verify all six stages update when latitude, spin, and altitude change; all nine
information buttons work by mouse and keyboard; both modes explain different
landing outcomes; recording starts, stops, plays, and downloads; the summary
contains setup/actions/maximum drift/conclusion; unsupported recording leaves
the session explanation usable; and the interface works above and below the
900 px breakpoint.

- [ ] **Step 6: Review the exact public file set and commit**

Run: `git status --short && git diff --check`

Expected: no generated recording/session files and no whitespace errors.

```bash
git add .gitignore README.md index.html main.js physics.js lesson.js session.js recorder.js package.json tests
git commit -m "docs: prepare guided model for publishing"
```

- [ ] **Step 7: Request action-time publishing confirmation**

Present the repository name `earth-inertia-model`, public visibility, exact
tracked file list, and proposed static-hosting destination. Create the public
repository and deployment only after the user confirms that external action.
