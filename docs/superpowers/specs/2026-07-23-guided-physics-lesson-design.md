# Guided Physics Lesson and Session Recording

## Purpose

Expand the existing Three.js Earth-inertia visualization into a guided lesson
for general adults. The lesson must explain, with simple live mathematics, why
an object launched straight upward normally returns near its launch point and
what would be required to hover while Earth rotates underneath it.

The current 3D scene and control panel remain the primary experience. New
explanations must support exploration without hiding or replacing the model.

## Teaching flow

A collapsible lesson panel presents six sequential stages:

1. **You already have sideways speed.** Explain Earth's angular velocity and
   the launch point's tangential speed:
   `v_ground = omega * R * cos(latitude)`.
2. **Going upward does not erase that speed.** Apply Newton's first law:
   without a horizontal force, the object's horizontal momentum continues.
3. **Altitude changes the geometry.** Compare the retained sideways speed with
   the speed needed to remain above the same rotating surface point:
   `v_sync = omega * (R + h) * cos(latitude)`.
4. **Gravity does not stop at the atmosphere.** Show
   `F = G * M * m / r^2` and `g(r) = G * M / r^2`; explain that leaving the
   atmosphere is not the same as escaping Earth's gravity.
5. **True hovering requires continuous thrust.** Explain the two separate
   requirements: cancel the inherited sideways velocity and oppose gravity.
6. **Landing somewhere else requires speed matching.** Calculate the
   horizontal velocity difference between the object and the destination
   surface. Explain that descending without matching it produces a dangerous
   sideways impact rather than a gentle landing.

Each stage contains:

- a short plain-language claim;
- a formula;
- definitions for every symbol;
- substitution using the current slider values;
- a calculated result with units;
- a one-sentence interpretation;
- previous and next controls.

The model uses familiar Earth-scale values for education while clearly
labelling visual animation speed and altitude as accelerated or scaled. It
must not imply that the displayed animation is real-time or geometrically
to scale.

## Information icons

Small accessible information buttons appear beside:

- mode;
- Earth's spin rate;
- launch latitude;
- maximum altitude;
- ground speed;
- object sideways speed;
- drift angle;
- trajectory trail;
- radius guide lines.

Activating an icon opens one compact explanation attached to that term. Icons
have keyboard focus, accessible names, and support Escape and outside-click
dismissal. Only one explanation may be open at a time.

## Live calculation model

The lesson reads one shared simulation state: mode, spin multiplier, latitude,
altitude, elapsed simulation time, ground angle, object angle, ground speed,
object speed, and angular drift. A calculation layer derives explanatory
values from that state, and both the readout and lesson render from those
values. This prevents the equations from disagreeing with the visualization.

The explanatory calculations use SI units internally and format large values
as kilometres, kilometres per hour, or degrees when those units are easier to
understand. Every value includes its unit.

The two modes are described precisely:

- **Keeps sideways speed:** no deliberate horizontal braking is applied.
- **Cancels sideways speed:** an idealized engine removes inertial sideways
  velocity and then supplies the forces needed to maintain the demonstration.

The hover mode must be labelled hypothetical and powered, not a free
consequence of reaching space.

## Recording and session explanation

The Record control has two coordinated outputs:

1. **Video:** use `canvas.captureStream()` and `MediaRecorder` to capture the
   Three.js canvas as a downloadable WebM file. The interface shows recording
   state, elapsed recording time, and a Stop control. If the browser does not
   support recording, the lesson remains usable and displays a clear message.
2. **Session log:** timestamp mode changes, slider changes, relaunches,
   pause/resume actions, lesson-stage visits, and periodic physics snapshots.
   When recording stops, generate a structured explanation of what happened
   during that session.

The generated explanation includes the starting setup, a chronological list of
meaningful actions, representative formula substitutions, the largest observed
drift, the final state, and a concise conclusion. Users can read it in a modal
or drawer and download it as a plain-text file.

Only the 3D canvas is recorded. The generated session explanation documents
the control-panel and lesson interactions that are not visible in the video.
No microphone, camera, account, upload, or external storage is used.

## Layout and responsive behavior

The existing right-hand control panel remains intact. A lesson button opens a
second collapsible panel on desktop. On narrower screens, controls and lesson
use mutually exclusive drawers so the 3D scene retains usable space. Tooltips
must remain within the viewport.

Recording controls stay visible near Pause and Relaunch. The live recording
indicator uses text and shape in addition to color.

## Code organization

- `index.html`: semantic markup, styles, lesson container, information
  popovers, recording controls, and session-summary container.
- `main.js`: scene and animation remain here, but expose a normalized
  simulation-state snapshot and subscribe to UI events.
- `physics.js`: pure calculation and formatting functions for equations and
  interpretations.
- `lesson.js`: lesson navigation, information popovers, live equation
  rendering, recording event log, and session-summary generation.
- `tests/physics.test.js`: dependency-free Node tests for calculation
  functions and edge cases.

The site remains static and requires no build step. Browser modules use local
relative imports; Three.js continues to load through the existing import map.

## Error handling

- Clamp and validate all numeric inputs before calculations.
- Avoid division by zero and non-finite formatted values.
- Explain that tangential speed approaches zero near the poles.
- Disable video download until a recording successfully finishes.
- Preserve the session log if video recording is unavailable or fails.
- Stop active recording cleanly when the page unloads.

## Verification

Automated tests cover:

- equatorial and latitude-adjusted tangential speed;
- synchronization speed at altitude;
- gravitational acceleration versus radius;
- relative landing speed and angular drift;
- unit formatting and invalid inputs;
- session-summary results from a deterministic event log.

Manual browser verification covers:

- all six lesson stages with live slider updates;
- every information icon by mouse and keyboard;
- both simulation modes;
- video start, stop, playback, and download;
- session explanation generation and text download;
- desktop and narrow layouts;
- clear fallback behavior when `MediaRecorder` is unavailable.

## Publishing

After implementation and verification, publish the project to a public GitHub
repository named `earth-inertia-model` and enable static hosting for a live
URL. Keep the repository free of generated recordings and other local user
data. Publishing happens only after a final review of the exact files and an
action-time confirmation because it makes the source publicly accessible.

## Out of scope

- Exact rocket trajectory optimization or fuel-mass modelling;
- full orbital propagation;
- atmospheric weather or wind simulation;
- microphone narration;
- cloud storage, accounts, or sharing;
- recording the entire browser window or operating-system screen.
