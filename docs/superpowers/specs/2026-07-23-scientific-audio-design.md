# Scientific Audio and Sonification Design

## Goal

Add a polished scientific/realistic sound layer that makes the simulation's
actions and changing physics easier to perceive. The audio is an educational
sonification, not a claim that sound travels through space.

## Chosen approach

Use a hybrid of procedural sonification and restrained interface effects. All
sound is generated in the browser with the Web Audio API, so the static site
needs no downloaded music files, licenses, or additional dependencies.

The experience should be calm enough for a full guided lesson. Continuous
layers must change smoothly, while controls receive short and distinct cues.

## Audio architecture

Create an `audio.js` module with one public initializer. It owns:

- Audio-context startup and browser autoplay handling.
- A master gain node and separate ambient/effects buses.
- Continuous Earth and object voices.
- Short synthesized action cues.
- Parameter smoothing, mute, volume, and cleanup.
- A recording output stream for the existing session recorder.

The module listens to the existing `simulation:update`, `simulation:action`,
and `lesson:stage` events. This keeps sound generation separate from the
Three.js scene and physics calculations.

## Continuous sonification

### Earth rotation

A quiet, low mechanical pulse represents Earth rotation. Its pulse rate and
brightness rise with `spinMultiplier`. Changes are ramped rather than applied
instantly, preventing clicks and abrupt jumps.

### Object movement

A filtered-noise movement texture represents the launched object's motion.
Its level follows object sideways speed, while its filter color follows
altitude. The texture fades when the simulation pauses.

### Artificial hover mode

Hover mode adds a sparse, slightly unstable tone. It communicates that an
external force must continually cancel the inherited sideways velocity. The
tone remains subtle and disappears in inertia mode.

All continuous voices are deliberately non-literal. A nearby information
control explains that they map silent physical data into audible changes.

## Action cues

Short cues provide feedback without interrupting the ambient layer:

- Mode change: two related tones, with a tenser interval for hover mode.
- Spin, latitude, and altitude sliders: quiet stepped ticks, rate-limited
  during dragging.
- View buttons and visual guides: soft neutral clicks.
- Pause/play: descending/ascending two-note cues.
- Relaunch: a brief low-to-high launch sweep.
- Lesson open, close, previous, and next: gentle navigation tones.
- Record start/stop: clear but restrained confirmation cues.

Rapid actions are rate-limited so slider movement and repeated clicks never
create a harsh burst of sound.

## Controls and accessibility

Add a compact **Sound** section to the control panel:

- An explicit **Enable sound / Mute** button.
- A volume slider with a visible percentage.
- An information icon explaining sonification and the silence of space.

Sound starts only after explicit user interaction, satisfying browser autoplay
rules and avoiding surprise audio. The interface remains fully usable if Web
Audio is unavailable. The control exposes pressed/disabled state and uses
accessible labels.

## Recording integration

The audio engine exposes a `MediaStream` from a
`MediaStreamAudioDestinationNode`. When recording begins, the recorder combines
that audio track with the canvas video track. If sound is muted, disabled, or
unsupported, recording continues normally as silent video plus physics notes.

Only the generated simulation audio is recorded. No microphone permission is
requested.

## Data flow

1. The user explicitly enables sound.
2. `simulation:update` snapshots drive smoothed continuous voices.
3. `simulation:action` and `lesson:stage` events trigger rate-limited cues.
4. Sound controls update the master gain without changing simulation state.
5. The recorder optionally merges the audio engine's output track with the
   canvas capture stream.

## Error handling

- Failed or blocked audio startup leaves the simulation running and shows sound
  as unavailable.
- Invalid physics values are clamped before they reach oscillators or filters.
- Suspending the browser tab ramps audio down; resuming restores it only when
  sound is enabled.
- Audio recording failure falls back to the current silent video path.

## Testing

Unit tests cover pure mapping helpers, including normalization, clamping,
rate-limiting decisions, and safe frequency/gain ranges. Recorder tests verify
that an available audio track is merged and that missing audio preserves the
existing behavior.

Manual browser verification covers:

- Enabling, muting, and adjusting volume.
- Smooth response to spin, altitude, object motion, pause, and both modes.
- Distinct cues for controls, lesson navigation, and recording.
- No audible clicks, runaway volume, or excessive slider cue repetition.
- A downloaded recording containing simulation audio when sound is enabled.
- Graceful behavior when audio is blocked or unsupported.

## Scope boundaries

This change does not add narration, microphone capture, external music files,
or physically literal sound propagation. It does not alter the physics model.
