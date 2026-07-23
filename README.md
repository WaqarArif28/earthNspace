# Why don't you land somewhere else?

An interactive 3D physics lesson about a classic misconception: if you travel
straight upward, wait while Earth rotates, and descend, why do you not get a
free trip to a different location?

The key is inherited sideways motion. Before launch, you, the ground, and most
of the atmosphere rotate together. A vertical launch does not automatically
cancel that velocity. Leaving the atmosphere also does not switch off gravity.

## Guided explanation

Select **Explain it step by step** for six live stages:

1. **Inherited ground speed:** `v = ωR cos(latitude)`
2. **Inertia:** `pₓ = mvₓ` and nearly zero sideways force means the sideways
   velocity continues
3. **Altitude geometry:** `v_sync = ω(R + h) cos(latitude)`
4. **Gravity beyond the atmosphere:** `g(r) = GM / r²`
5. **Powered hover:** engines must cancel `v_ground` and provide
   `F_thrust ≈ mg`
6. **Landing-speed matching:** `v_relative = |v_ground - v_object|`

Every stage defines its symbols, substitutes the current slider values, solves
the equation with units, and explains the result in plain language.

The small **i** buttons explain modes, spin rate, latitude, altitude, trails,
guide lines, ground speed, object speed, and drift.

## Simulation controls

- **Mode:** compare retained sideways speed with an idealized powered hover
  that cancels it.
- **Earth's spin rate:** accelerates the teaching calculation and animation.
  It is not a real-time display.
- **Launch latitude:** demonstrates why surface speed is greatest near the
  equator and approaches zero near a pole.
- **Maximum altitude:** changes the visually scaled ascent and the real-world
  values shown in the equations.
- **View:** orbit freely or use top-down and side presets.
- **Trajectory / radius guides:** compare the object's path and angular
  position with the rotating launch point.
- **Real Earth defaults:** restores physical inertia mode, the real `1.0×`
  equation spin rate, play, and relaunch. It preserves latitude and altitude
  because they are scenario choices rather than universal constants.

The scene is intentionally accelerated and visually scaled. The educational
readouts use SI physics values, but the animation is not a full spacecraft
trajectory or orbital propagator.

## Scientific sound

Select **Enable sound** to hear procedural sonification. A quiet mechanical
pulse follows Earth spin, while four sparse ancient-cosmic horn tones mark
ascent milestones. There is no continuous object-movement hiss. Existing
control cues remain distinct. The tones make silent data audible; they do not
represent sound traveling through space. Sound is generated locally, uses no
microphone, and is included in session video when enabled.

## Recording

Select **Record** to capture:

- a WebM video of the Three.js canvas;
- mode, parameter, pause, relaunch, view, and lesson-step actions;
- periodic physics snapshots;
- a generated text explanation with setup, actions, formula results, maximum
  drift, and the final conclusion.

After selecting **Stop**, the site offers separate video and text downloads.
Everything stays in the browser. It does not use a microphone, camera, account,
upload, or cloud storage.

If `MediaRecorder` or canvas capture is unavailable, the event log and written
physics explanation still work.

## Run locally

This is a static site with no build step and no installed runtime dependencies.
Three.js loads from jsDelivr through the import map.

```bash
python -m http.server 8765 --bind 127.0.0.1
```

Open <http://127.0.0.1:8765/>.

## Tests

Node.js 24's built-in test runner verifies calculations, formatting, lesson
content, recording helpers, session summaries, and required HTML structure.

```bash
npm test
```

## Files

- `index.html` — layout, controls, lesson drawer, recording UI, and styles
- `main.js` — Three.js scene and normalized simulation state
- `audio.js` — procedural Web Audio voices, cues, and controls
- `audio-mapping.js` — safe physics-to-sound parameter mapping
- `physics.js` — pure equations, validation, and unit formatting
- `lesson.js` — six lesson stages and information popovers
- `session.js` — deterministic event logging and explanations
- `recorder.js` — canvas recording and download coordination
- `tests/` — dependency-free Node tests

## Publishing

The project is ready for any static host. For GitHub Pages, publish the
repository root from the default branch. Generated `.webm` recordings and
session text files are excluded from git.
