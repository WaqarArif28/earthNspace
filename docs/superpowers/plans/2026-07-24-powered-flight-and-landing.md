# Powered Flight and Landing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add ignition, launch-speed presets, live thrust, gravity-driven radial flight, powered landing, calculated touchdown coordinates, impact consequences, quiet sound, and recorded explanations to the Earth-inertia lesson.

**Architecture:** Keep Three.js and browser coordination in `main.js`, and put all new calculations in dependency-free pure modules. `flight.js` owns the radial state machine and integrator; `geography.js` owns landing coordinates, distance, direction, and reference-city lookup; existing physics, audio, lesson, and session modules consume those results through explicit snapshots and events.

**Tech Stack:** Static HTML/CSS, browser ES modules, Three.js from the existing CDN import map, Web Audio API, MediaRecorder, Node.js built-in test runner, Codex Sites packaging and hosting.

## Global Constraints

- Model radial flight above a rotating spherical Earth with central gravity.
- Omit atmosphere, wind, terrain, changing vehicle mass, fuel limits, and orbital steering, and state these limits in the interface.
- Launch speed range is `0` to `7,000 m/s`; presets are `500`, `2,000`, and `5,000 m/s`.
- Maximum engine acceleration is `30 m/s²`; model range ends at ten Earth radii.
- `Land now` may command radial acceleration inward or outward up to `30 m/s²`, but must never change east-west velocity.
- Controlled contact requires vertical speed at most `5 m/s` and sideways-relative speed at most `10 m/s`.
- Contact at `100 m/s` combined speed or above is classified as catastrophic.
- Longitude wraps to `[-180°, 180°)`; latitude stays in `[-90°, 90°]`.
- Sound remains opt-in, restrained, capped, and free of continuous movement hiss.
- No runtime dependencies or build installation steps may be added.

---

### Task 1: Pure Radial Flight State Machine

**Files:**
- Create: `flight.js`
- Create: `tests/flight.test.js`

**Interfaces:**
- Produces: `MAX_ENGINE_ACCEL_MPS2`, `MAX_SIMULATION_RADIUS_M`, `hoverThrottle(radiusM)`, `radialAcceleration(radiusM, throttle)`, `createFlightState()`, `igniteFlight(state, initialSpeedMps)`, `requestLanding(state)`, and `stepFlight(state, input)`.
- `stepFlight` input: `{ dtSeconds, throttle }`.
- Flight state: `{ phase, radiusM, radialVelocityMps, elapsedSeconds, peakAltitudeM, landingRequested, landingAccelerationMps2 }`.

- [ ] **Step 1: Write failing flight-equation tests**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_ENGINE_ACCEL_MPS2,
  hoverThrottle,
  radialAcceleration,
} from '../flight.js';
import { EARTH_RADIUS_M } from '../physics.js';

test('surface hover throttle balances gravity near one third throttle', () => {
  const throttle = hoverThrottle(EARTH_RADIUS_M);
  assert.ok(throttle > 0.32 && throttle < 0.34);
  assert.ok(Math.abs(radialAcceleration(EARTH_RADIUS_M, throttle)) < 1e-9);
});

test('zero throttle accelerates downward and full throttle upward', () => {
  assert.ok(radialAcceleration(EARTH_RADIUS_M, 0) < -9.7);
  assert.ok(
    radialAcceleration(EARTH_RADIUS_M, 1) >
      MAX_ENGINE_ACCEL_MPS2 - 10,
  );
});
```

- [ ] **Step 2: Verify the equation tests fail because `flight.js` is absent**

Run: `node --test tests/flight.test.js`

Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `flight.js`.

- [ ] **Step 3: Implement bounded thrust and hover calculations**

```js
import {
  EARTH_RADIUS_M,
  G,
  EARTH_MASS_KG,
  clampFinite,
  gravityAtRadius,
} from './physics.js';

export const MAX_ENGINE_ACCEL_MPS2 = 30;
export const MAX_SIMULATION_RADIUS_M = EARTH_RADIUS_M * 10;

export function hoverThrottle(radiusM) {
  return clampFinite(
    gravityAtRadius(radiusM) / MAX_ENGINE_ACCEL_MPS2,
    0,
    1,
    0,
  );
}

export function radialAcceleration(radiusM, throttle) {
  const q = clampFinite(throttle, 0, 1, 0);
  const radius = clampFinite(
    radiusM,
    EARTH_RADIUS_M,
    MAX_SIMULATION_RADIUS_M,
    EARTH_RADIUS_M,
  );
  return q * MAX_ENGINE_ACCEL_MPS2 -
    G * EARTH_MASS_KG / (radius * radius);
}
```

- [ ] **Step 4: Verify the equation tests pass**

Run: `node --test tests/flight.test.js`

Expected: 2 tests pass and 0 fail.

- [ ] **Step 5: Add failing phase, landing, and range tests**

```js
import {
  createFlightState,
  igniteFlight,
  requestLanding,
  stepFlight,
  MAX_SIMULATION_RADIUS_M,
} from '../flight.js';

test('flight transitions from ready through ignition to touchdown', () => {
  const ready = createFlightState();
  const flying = igniteFlight(ready, 500);
  assert.equal(ready.phase, 'ready');
  assert.equal(flying.phase, 'flying');
  assert.equal(flying.radialVelocityMps, 500);

  const landing = requestLanding(flying);
  assert.equal(landing.phase, 'landing');

  let current = {
    ...landing,
    radiusM: EARTH_RADIUS_M + 2,
    radialVelocityMps: -4,
  };
  current = stepFlight(current, { dtSeconds: 1, throttle: 0 });
  assert.equal(current.phase, 'landed');
  assert.equal(current.radiusM, EARTH_RADIUS_M);
});

test('landing guidance never changes non-radial state and is acceleration bounded', () => {
  const state = requestLanding({
    ...igniteFlight(createFlightState(), 2_000),
    radiusM: EARTH_RADIUS_M + 10_000,
  });
  const next = stepFlight(state, { dtSeconds: 0.05, throttle: 1 });
  assert.ok(Math.abs(next.landingAccelerationMps2) <= 30);
  assert.ok(next.radialVelocityMps < state.radialVelocityMps);
});

test('flight pauses when the model range is exceeded', () => {
  const state = {
    ...igniteFlight(createFlightState(), 1_000),
    radiusM: MAX_SIMULATION_RADIUS_M - 1,
  };
  const next = stepFlight(state, { dtSeconds: 0.1, throttle: 1 });
  assert.equal(next.phase, 'range-exceeded');
  assert.equal(next.radiusM, MAX_SIMULATION_RADIUS_M);
});
```

- [ ] **Step 6: Verify the new tests fail for missing state functions**

Run: `node --test tests/flight.test.js`

Expected: FAIL because `createFlightState`, `igniteFlight`, `requestLanding`, and `stepFlight` are not exported.

- [ ] **Step 7: Implement immutable phase transitions and bounded integration**

Implement the exported functions with these rules:

```js
const PHASES = new Set([
  'ready',
  'flying',
  'landing',
  'landed',
  'range-exceeded',
]);

export function createFlightState() {
  return {
    phase: 'ready',
    radiusM: EARTH_RADIUS_M,
    radialVelocityMps: 0,
    elapsedSeconds: 0,
    peakAltitudeM: 0,
    landingRequested: false,
    landingAccelerationMps2: 0,
  };
}

export function igniteFlight(state, initialSpeedMps) {
  if (state?.phase !== 'ready') return { ...state };
  return {
    ...state,
    phase: 'flying',
    radialVelocityMps: clampFinite(initialSpeedMps, 0, 7_000, 0),
  };
}

export function requestLanding(state) {
  if (!state || !['flying', 'landing'].includes(state.phase)) {
    return { ...state };
  }
  return { ...state, phase: 'landing', landingRequested: true };
}
```

For `stepFlight`, cap `dtSeconds` to `0.05`, use semi-implicit Euler
(`vNext = v + a*dt`, then `rNext = r + vNext*dt`), interpolate touchdown at
`EARTH_RADIUS_M`, track elapsed time and peak altitude, and stop at
`MAX_SIMULATION_RADIUS_M`. In landing phase, choose a signed acceleration
limited to `[-30, 30] m/s²` that approaches:

```js
const altitudeM = Math.max(0, radiusM - EARTH_RADIUS_M);
const targetDescentMps = -Math.min(
  250,
  Math.max(5, Math.sqrt(2 * MAX_ENGINE_ACCEL_MPS2 * altitudeM) * 0.45),
);
const desiredAcceleration = (targetDescentMps - radialVelocityMps) / 1.5;
```

Add gravity to the commanded landing acceleration and clamp the net result to
`[-30, 30]`.

- [ ] **Step 8: Run flight tests and the full suite**

Run: `node --test tests/flight.test.js && npm test`

Expected: flight tests pass; the existing 36 tests remain green.

- [ ] **Step 9: Commit the radial model**

```bash
git add flight.js tests/flight.test.js
git commit -m "feat: add powered radial flight model"
```

---

### Task 2: Landing Geography and Reference Cities

**Files:**
- Create: `geography.js`
- Create: `tests/geography.test.js`

**Interfaces:**
- Produces: `wrapLongitudeDeg(value)`, `haversineDistanceM(a, b)`, `landingDirection(launchLongitudeDeg, landingLongitudeDeg)`, `landingCoordinates({ latitudeDeg, objectAngleRad, earthAngleRad, launchLongitudeDeg })`, and `nearestReferenceCity(coordinates)`.
- Coordinates use `{ latitudeDeg, longitudeDeg }`.

- [ ] **Step 1: Write failing coordinate tests**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  wrapLongitudeDeg,
  haversineDistanceM,
  landingDirection,
  landingCoordinates,
  nearestReferenceCity,
} from '../geography.js';

test('longitude wraps into the signed half-open interval', () => {
  assert.equal(wrapLongitudeDeg(181), -179);
  assert.equal(wrapLongitudeDeg(-181), 179);
  assert.equal(wrapLongitudeDeg(180), -180);
});

test('distance and direction handle the date line', () => {
  const distance = haversineDistanceM(
    { latitudeDeg: 0, longitudeDeg: 179 },
    { latitudeDeg: 0, longitudeDeg: -179 },
  );
  assert.ok(distance > 220_000 && distance < 223_000);
  assert.equal(landingDirection(179, -179), 'east');
});

test('touchdown longitude combines inertial and Earth angles', () => {
  const result = landingCoordinates({
    latitudeDeg: 51.48,
    launchLongitudeDeg: 0,
    objectAngleRad: 0.1,
    earthAngleRad: 0.3,
  });
  assert.equal(result.latitudeDeg, 51.48);
  assert.ok(result.longitudeDeg < -11 && result.longitudeDeg > -12);
});

test('Greenwich resolves to London as the nearest reference city', () => {
  const result = nearestReferenceCity({
    latitudeDeg: 51.48,
    longitudeDeg: 0,
  });
  assert.equal(result.name, 'London');
  assert.ok(result.distanceM < 20_000);
});
```

- [ ] **Step 2: Verify geography tests fail**

Run: `node --test tests/geography.test.js`

Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `geography.js`.

- [ ] **Step 3: Implement wrapping, haversine distance, and direction**

Use `EARTH_RADIUS_M` and these exact formulas:

```js
export function wrapLongitudeDeg(value) {
  const longitude = Number.isFinite(Number(value)) ? Number(value) : 0;
  return ((longitude + 180) % 360 + 360) % 360 - 180;
}

export function haversineDistanceM(a = {}, b = {}) {
  const lat1 = clampLatitude(a.latitudeDeg) * Math.PI / 180;
  const lat2 = clampLatitude(b.latitudeDeg) * Math.PI / 180;
  const dLat = lat2 - lat1;
  const dLon = wrapLongitudeDeg(
    Number(b.longitudeDeg) - Number(a.longitudeDeg),
  ) * Math.PI / 180;
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return EARTH_RADIUS_M * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}
```

`landingDirection` returns `east`, `west`, or `same location` from the signed
wrapped delta.

- [ ] **Step 4: Add touchdown coordinates and a bundled city list**

`landingCoordinates` adds the launch longitude to the relative inertial/Earth
angle difference and wraps the result. Add at least 40 geographically
distributed major reference cities as frozen `{ name, country, latitudeDeg,
longitudeDeg }` objects. `nearestReferenceCity` calculates each haversine
distance and returns the closest city plus `distanceM`.

- [ ] **Step 5: Run geography tests and full suite**

Run: `node --test tests/geography.test.js && npm test`

Expected: all geography tests and existing tests pass.

- [ ] **Step 6: Commit geography calculations**

```bash
git add geography.js tests/geography.test.js
git commit -m "feat: calculate landing geography"
```

---

### Task 3: Contact Physics and Expanded Snapshots

**Files:**
- Modify: `physics.js`
- Modify: `tests/physics.test.js`

**Interfaces:**
- Produces: `combinedContactSpeed(verticalMps, sidewaysMps)`, `classifyContact(verticalMps, sidewaysMps)`, and expanded `buildPhysicsSnapshot(input)`.
- Snapshot adds `phase`, `flightTimeSeconds`, `verticalSpeedMps`, `verticalAccelerationMps2`, `throttle`, `hoverThrottle`, `peakAltitudeM`, `launchLongitudeDeg`, `landingLongitudeDeg`, `surfaceDistanceM`, `landingDirection`, `nearestCity`, `combinedContactSpeedMps`, and `contactClassification`.

- [ ] **Step 1: Add failing contact-speed tests**

```js
test('combined contact speed uses perpendicular velocity components', () => {
  assert.equal(combinedContactSpeed(3, 4), 5);
});

test('contact classification exposes controlled, dangerous, and catastrophic results', () => {
  assert.equal(classifyContact(5, 10), 'controlled');
  assert.equal(classifyContact(6, 0), 'dangerous');
  assert.equal(classifyContact(0, 100), 'catastrophic');
});
```

- [ ] **Step 2: Verify the tests fail for missing exports**

Run: `node --test tests/physics.test.js`

Expected: FAIL because `combinedContactSpeed` and `classifyContact` are absent.

- [ ] **Step 3: Implement contact functions**

```js
export function combinedContactSpeed(verticalMps, sidewaysMps) {
  const vertical = clampFinite(
    Math.abs(Number(verticalMps)),
    0,
    Number.MAX_SAFE_INTEGER,
    0,
  );
  const sideways = clampFinite(
    Math.abs(Number(sidewaysMps)),
    0,
    Number.MAX_SAFE_INTEGER,
    0,
  );
  return Math.hypot(vertical, sideways);
}

export function classifyContact(verticalMps, sidewaysMps) {
  const vertical = Math.abs(Number(verticalMps) || 0);
  const sideways = Math.abs(Number(sidewaysMps) || 0);
  const combined = combinedContactSpeed(vertical, sideways);
  if (combined >= 100) return 'catastrophic';
  if (vertical <= 5 && sideways <= 10) return 'controlled';
  return 'dangerous';
}
```

- [ ] **Step 4: Add a failing expanded-snapshot test**

Create an input with `phase: 'landed'`, flight values, and geography values.
Assert that all new fields are returned with finite values and that
`contactClassification` matches the component speeds.

- [ ] **Step 5: Expand `buildPhysicsSnapshot` minimally**

Sanitize the new inputs, retain existing field names for compatibility, and
derive `combinedContactSpeedMps` and `contactClassification`. Do not import
Three.js or browser APIs.

- [ ] **Step 6: Run physics and full tests**

Run: `node --test tests/physics.test.js && npm test`

Expected: all physics and existing tests pass.

- [ ] **Step 7: Commit contact physics**

```bash
git add physics.js tests/physics.test.js
git commit -m "feat: report touchdown consequences"
```

---

### Task 4: Flight Controls, Readouts, and Result Card

**Files:**
- Modify: `index.html`
- Modify: `tests/structure.test.js`

**Interfaces:**
- Produces DOM IDs used by `main.js`: `sl-longitude`, `val-longitude`,
  `sl-launch-speed`, `val-launch-speed`, `preset-speed-low`,
  `preset-speed-high`, `preset-speed-space`, `sl-throttle`, `val-throttle`,
  `hover-throttle-marker`, `btn-ignite`, `btn-land`, `flight-status`,
  `ro-vertical-speed`, `ro-vertical-acceleration`, `ro-flight-time`,
  `ro-peak-altitude`, `landing-result`, and all landing result value IDs.

- [ ] **Step 1: Add failing semantic-structure assertions**

```js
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
    assert.match(html, new RegExp(`id=["']${id}["']`));
  }
  assert.match(html, /aria-live=["']polite["']/);
  assert.match(html, /data-info=["']launch-speed["']/);
  assert.match(html, /data-info=["']throttle["']/);
  assert.match(html, /data-info=["']landing-result["']/);
});
```

- [ ] **Step 2: Verify the structure test fails**

Run: `node --test tests/structure.test.js`

Expected: FAIL on the first missing flight-control ID.

- [ ] **Step 3: Replace maximum altitude with flight controls**

In `index.html`:

- remove the `Maximum altitude` slider;
- add longitude `-180` to `180`;
- add launch speed `0` to `7000`;
- add preset buttons for `500`, `2000`, and `5000 m/s`;
- add throttle `0` to `100`;
- add a visual hover marker inside the throttle track;
- add semantic `Ignite`, `Land now`, and existing `Relaunch` controls;
- default `Land now` to disabled;
- add live flight readouts and an `aria-live="polite"` status;
- add a hidden touchdown result card with every result from the spec;
- add responsive CSS that preserves the current visual language.

- [ ] **Step 4: Add information buttons for every new scientific term**

Use existing `.info-btn` markup and unique `data-info` values for longitude,
launch speed, throttle, hover throttle, vertical speed, landing result, and
contact speed.

- [ ] **Step 5: Run structure and full tests**

Run: `node --test tests/structure.test.js && npm test`

Expected: structure and existing tests pass.

- [ ] **Step 6: Commit interface structure**

```bash
git add index.html tests/structure.test.js
git commit -m "feat: add powered flight controls"
```

---

### Task 5: Three.js Flight and Touchdown Integration

**Files:**
- Modify: `main.js`
- Create: `tests/main-flight.test.js`

**Interfaces:**
- Consumes: flight state functions from Task 1, geography functions from Task 2, and expanded snapshots from Task 3.
- Produces window handlers `onLongitude`, `onLaunchSpeed`, `setLaunchSpeedPreset`, `onThrottle`, `ignite`, and `landNow`.

- [ ] **Step 1: Add failing orchestration-source tests**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../main.js', import.meta.url), 'utf8');

test('main coordinates pure flight and geography modules', () => {
  assert.match(source, /from '\.\/flight\.js'/);
  assert.match(source, /from '\.\/geography\.js'/);
  assert.match(source, /window\.ignite\s*=/);
  assert.match(source, /window\.landNow\s*=/);
  assert.match(source, /landingMarker/);
});
```

- [ ] **Step 2: Verify the source test fails**

Run: `node --test tests/main-flight.test.js`

Expected: FAIL on the missing `flight.js` import.

- [ ] **Step 3: Replace ascent progress with flight state**

Import the pure modules. Replace `ascentT`, `maxAltMult`, and
`ascentDuration` with:

```js
flight: createFlightState(),
launchLongitudeDeg: 0,
launchSpeedMps: 500,
throttle: 0.4,
objectTangentialSpeedMps: 0,
```

`ignite` initializes the flight and stores tangential speed as either the
launch-site ground speed or zero based on mode. `landNow` calls
`requestLanding`. Disable mode/coordinates after ignition and restore them on
relaunch.

- [ ] **Step 4: Advance radial and sideways motion**

Each playing frame:

1. advance Earth angle;
2. call `stepFlight`;
3. convert actual radius to a bounded visual radius using the existing scaled
   scene;
4. in inertia mode, advance object angle from retained linear tangential speed
   divided by current cylindrical radius;
5. in canceled mode, keep inertial object angle fixed;
6. stop at touchdown or range exceeded.

Keep actual physics values separate from visual scaling.

- [ ] **Step 5: Add launch and landing geography**

At touchdown:

- compute landing coordinates;
- compute distance and direction;
- find nearest reference city;
- create the expanded final snapshot;
- attach the landing marker to `earthGroup` at the computed local longitude;
- render and reveal the result card;
- emit a `touchdown` action containing the result.

- [ ] **Step 6: Update live UI and reset behavior**

Update flight status, vertical values, throttle marker, peak altitude, button
states, coordinate locks, and result visibility on every phase transition.
`Relaunch` clears the flight, landing marker, trail, result, and session event
state while preserving selected experiment settings.

- [ ] **Step 7: Run main-source and full tests**

Run: `node --test tests/main-flight.test.js && npm test`

Expected: all tests pass.

- [ ] **Step 8: Commit scene integration**

```bash
git add main.js tests/main-flight.test.js
git commit -m "feat: animate ignition and landing"
```

---

### Task 6: Quiet Powered-Flight Sonification

**Files:**
- Modify: `audio-mapping.js`
- Modify: `audio.js`
- Modify: `tests/audio.test.js`

**Interfaces:**
- Produces `engineToneHz`, `engineGain`, `landingGain`, and action cues for
  `ignite`, `land`, and `touchdown`.

- [ ] **Step 1: Add failing audio mapping tests**

```js
test('engine sound fades fully at zero throttle and stays restrained', () => {
  const silent = mapSnapshotToAudio({
    spinMultiplier: 1,
    throttle: 0,
    phase: 'flying',
  });
  const powered = mapSnapshotToAudio({
    spinMultiplier: 1,
    throttle: 1,
    phase: 'flying',
  });
  assert.equal(silent.engineGain, 0);
  assert.ok(powered.engineGain > 0 && powered.engineGain <= 0.05);
});

test('flight actions have distinct restrained cues', () => {
  assert.equal(cueForAction('ignite', true).name, 'ignite');
  assert.equal(cueForAction('land', true).name, 'landing');
  assert.equal(
    cueForAction('touchdown', { classification: 'catastrophic' }).name,
    'impact-heavy',
  );
});
```

- [ ] **Step 2: Verify audio tests fail**

Run: `node --test tests/audio.test.js`

Expected: FAIL because the engine mapping and new cues are absent.

- [ ] **Step 3: Add bounded audio parameters**

Map throttle to a filtered oscillator:

```js
const throttle = normalize(snapshot.throttle, 0, 1);
const engineActive =
  playing && ['flying', 'landing'].includes(snapshot.phase);

engineToneHz: 55 + throttle * 75,
engineGain: engineActive && throttle > 0
  ? Math.min(0.05, 0.008 + throttle * 0.032)
  : 0,
landingGain: playing && snapshot.phase === 'landing' ? 0.018 : 0,
```

Do not create a noise buffer or continuous movement source.

- [ ] **Step 4: Add ignition, landing, and touchdown cues**

Use short filtered oscillator envelopes. Controlled touchdown uses a quiet
consonant interval; dangerous uses a low brief thud; catastrophic uses one
heavier but capped low-frequency impact. Preserve master enable, mute, volume,
recording stream, Earth pulse, and sparse ascent horns.

- [ ] **Step 5: Run audio and full tests**

Run: `node --test tests/audio.test.js && npm test`

Expected: audio and existing tests pass with no continuous-noise mapping.

- [ ] **Step 6: Commit flight audio**

```bash
git add audio-mapping.js audio.js tests/audio.test.js
git commit -m "feat: sonify ignition and landing"
```

---

### Task 7: Explanations, Information Popovers, and Recording

**Files:**
- Modify: `lesson.js`
- Modify: `session.js`
- Modify: `tests/lesson.test.js`
- Modify: `tests/session.test.js`

**Interfaces:**
- Consumes expanded snapshots and action events.
- Produces plain-language solved equations and recorded touchdown conclusions.

- [ ] **Step 1: Add failing lesson tests**

Assert that information copy includes:

- `a = thrust/mass − GM/r²`;
- hover throttle;
- launch longitude;
- vertical landing burn;
- combined contact speed;
- the omitted atmosphere/wind/fuel limitations.

Add a lesson-stage assertion that the landing step uses actual final vertical
and sideways velocity components when `phase === 'landed'`.

- [ ] **Step 2: Verify lesson tests fail**

Run: `node --test tests/lesson.test.js`

Expected: FAIL on missing powered-flight equations.

- [ ] **Step 3: Add powered-flight explanations**

Extend the lesson snapshot defaults and information-popover map. Preserve the
existing six-stage sequence, but update altitude/gravity and landing stages to
solve the new live equations. Do not imply sound travels through space or that
the radial model is a full orbital prediction.

- [ ] **Step 4: Add failing session tests**

Append `launchSpeed`, `ignite`, `throttle`, `land`, and `touchdown` events.
Assert the summary contains launch/landing coordinates, nearest reference city,
peak altitude, flight time, vertical and sideways speeds, combined speed,
classification, and the correct mode-specific consequence.

- [ ] **Step 5: Verify session tests fail**

Run: `node --test tests/session.test.js`

Expected: FAIL because new events and result sections are not described.

- [ ] **Step 6: Expand session event descriptions and summary**

Throttle events should be recorded only when the rounded percentage changes by
at least 5 points or 500 ms has elapsed. The final text must include:

```text
VERTICAL FLIGHT CHECK
a_r = q a_engine − GM/r²

LANDING LOCATION
landing longitude = object inertial longitude − Earth rotation

CONTACT CHECK
v_contact = √(v_vertical² + v_sideways,relative²)
```

Substitute the recorded values and add the consequence paragraph.

- [ ] **Step 7: Run lesson, session, and full tests**

Run: `node --test tests/lesson.test.js tests/session.test.js && npm test`

Expected: all tests pass.

- [ ] **Step 8: Commit teaching and recording updates**

```bash
git add lesson.js session.js tests/lesson.test.js tests/session.test.js
git commit -m "feat: explain recorded landings"
```

---

### Task 8: Build Packaging and Documentation

**Files:**
- Modify: `scripts/build-sites.mjs`
- Modify: `README.md`
- Modify: `tests/structure.test.js`

**Interfaces:**
- Produces a deployment archive containing `flight.js` and `geography.js`.

- [ ] **Step 1: Add a failing production-build assertion**

```js
test('production build includes flight and geography modules', () => {
  const buildSource = readFileSync(
    new URL('../scripts/build-sites.mjs', import.meta.url),
    'utf8',
  );
  assert.match(buildSource, /flight\.js/);
  assert.match(buildSource, /geography\.js/);
});
```

- [ ] **Step 2: Verify the build assertion fails**

Run: `node --test tests/structure.test.js`

Expected: FAIL because the new modules are not copied.

- [ ] **Step 3: Include modules and update README**

Add `flight.js` and `geography.js` to the static-file list. Document ignition,
launch-speed presets, live throttle, hover throttle, landing, destination
results, impact classifications, quiet flight sound, model limitations, and
recorded equations.

- [ ] **Step 4: Run full verification**

Run: `npm test && npm run build:sites && git diff --check`

Expected: all tests pass, Sites build exits 0, and diff check is silent.

- [ ] **Step 5: Commit packaging and docs**

```bash
git add scripts/build-sites.mjs README.md tests/structure.test.js
git commit -m "docs: explain powered landing model"
```

---

### Task 9: Browser Verification, Personal GitHub Push, and Private Deployment

**Files:**
- Verify only; no source changes expected.

**Interfaces:**
- Consumes the complete feature.
- Produces one verified source commit on personal `origin/main` and a private
  Sites deployment from that exact commit.

- [ ] **Step 1: Run fresh automated verification**

Run: `npm test && npm run build:sites && git diff --check && git status --short`

Expected: all tests pass, build exits 0, diff check is silent, and worktree is
clean.

- [ ] **Step 2: Verify the local interaction**

At `http://127.0.0.1:8765/`:

1. choose longitude, speed preset, and throttle;
2. ignite;
3. vary throttle and observe vertical acceleration;
4. verify zero throttle allows gravity-driven descent;
5. relaunch, ignite, and select `Land now` while ascending;
6. verify the landing controller does not change sideways speed;
7. verify result coordinates, city, distance, direction, and all impact values;
8. compare inertia and canceled-speed outcomes;
9. verify the canceled-speed result is unsafe;
10. enable sound and confirm quiet Earth, engine, landing, and impact cues with
    no movement hiss;
11. record and download the explanation.

Expected: both modes complete without console errors and results match their
live equations.

- [ ] **Step 3: Push the personal repository**

Run:

```bash
git push origin main
git ls-remote --heads origin main
git rev-parse HEAD
```

Expected: remote `WaqarArif28/earthNspace` main SHA equals local HEAD.

- [ ] **Step 4: Publish the private Sites version**

Follow `sites:sites-building` and `sites:sites-hosting`:

1. reuse `.openai/hosting.json` project ID;
2. obtain a short-lived source credential;
3. push exact HEAD to the Sites source repository;
4. package `dist/` with the Sites helper;
5. save one version using the same HEAD SHA;
6. deploy with owner-only access;
7. poll until deployment succeeds.

Expected: production deployment succeeds at the existing private Sites URL.

- [ ] **Step 5: Open and report deliverables**

Open the exact deployed URL in Codex. Report:

- private local URL;
- personal GitHub repository URL;
- private production URL;
- final test count;
- the new ignition, throttle, landing, destination, consequence, sound, and
  recording behavior.
