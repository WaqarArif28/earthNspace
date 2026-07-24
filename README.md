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
5. **Powered flight:** `aᵣ = q a_engine - GM/r²` shows how throttle and
   gravity determine vertical acceleration
6. **Landing consequences:**
   `v_contact = √(v_vertical² + v_sideways,relative²)`

Every stage defines its symbols, substitutes the current slider values, solves
the equation with units, and explains the result in plain language.

The small **i** buttons explain modes, spin rate, launch coordinates, initial
speed, throttle, hover throttle, trails, guide lines, live velocities, drift,
and touchdown results.

## Simulation controls

- **Mode:** compare retained sideways speed with an idealized powered hover
  that cancels it.
- **Earth's spin rate:** accelerates the teaching calculation and animation.
  It is not a real-time display.
- **Launch latitude:** demonstrates why surface speed is greatest near the
  equator and approaches zero near a pole.
- **Launch longitude:** provides a real starting meridian for the calculated
  touchdown coordinates.
- **Initial upward speed:** choose any value from `0` to `7,000 m/s`, or use
  the `500`, `2,000`, and `5,000 m/s` presets.
- **Live throttle:** controls up to `30 m/s²` of engine acceleration while
  gravity always acts. The interface marks the current hover throttle.
- **Ignite:** starts the radial flight with the selected initial speed.
- **Land now:** engages a bounded vertical-only landing burn without secretly
  correcting sideways speed.
- **View:** orbit freely or use top-down and side presets.
- **Trajectory / radius guides:** compare the object's path and angular
  position with the rotating launch point.
- **Real Earth defaults:** restores physical inertia mode, the real `1.0×`
  equation spin rate, play, and relaunch. Experiment coordinates, launch
  speed, and throttle remain selected.

At touchdown, the model reports launch and landing coordinates, the nearest
reference city, surface distance and direction, angular displacement, flight
time, peak altitude, vertical speed, sideways-relative speed, combined contact
speed, and a controlled/dangerous/catastrophic consequence.

The scene is intentionally accelerated and visually scaled. Physics readouts
use SI values for a radial, spherical-Earth model. Atmosphere, wind, terrain,
fuel use, changing vehicle mass, and orbital steering are omitted; this is not
a complete rocket trajectory or re-entry prediction.

## Scientific sound

Select **Enable sound** to hear procedural sonification. A quiet mechanical
pulse follows Earth spin, while four sparse ancient-cosmic horn tones mark
ascent milestones. A restrained engine tone follows active throttle and fades
fully at zero. Ignition, landing burn, and touchdown have brief distinct cues.
There is no continuous object-movement hiss or alarm loop. The tones make
silent data audible; they do not represent sound traveling through space.
Sound is generated locally, uses no microphone, and is included in session
video when enabled.

## Recording

Select **Record** to capture:

- a WebM video of the Three.js canvas;
- mode, coordinates, launch speed, ignition, throttle, landing, touchdown,
  pause, relaunch, view, and lesson-step actions;
- periodic physics snapshots;
- a generated text explanation with solved thrust/gravity, landing-coordinate,
  sideways-speed, and combined-contact equations.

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
- `flight.js` — pure radial flight state, thrust, gravity, and landing guidance
- `geography.js` — touchdown coordinates, distance, direction, and reference cities
- `physics.js` — pure equations, validation, and unit formatting
- `lesson.js` — six lesson stages and information popovers
- `session.js` — deterministic event logging and explanations
- `recorder.js` — canvas recording and download coordination
- `tests/` — dependency-free Node tests

## Publishing

The project is ready for any static host. For GitHub Pages, publish the
repository root from the default branch. Generated `.webm` recordings and
session text files are excluded from git.
