# Ancient Cosmic Animation Audio Revision

## Goal

Replace the simulation's constant movement-noise layer with sparse ancient
cosmic sounds while preserving the approved control cues and physics-driven
behavior.

## Scope

- Keep every existing button, slider, lesson, recording, and mode-change cue.
- Remove the looped filtered-noise movement voice and its audible hiss.
- Keep the low mechanical Earth voice, but reshape its pulse into a deeper
  ritual rhythm whose rate follows `spinMultiplier`.
- Represent object ascent with brief horn-like tonal swells at distinct altitude
  milestones rather than a continuous sound.
- Keep hover mode's restrained dark beating tone to represent sustained powered
  cancellation.
- Fade all animation voices while paused and restart milestone progression after
  relaunch.
- Continue routing all generated audio into recorded session video.

## Behavior

The audio engine tracks four ascent thresholds: 15%, 35%, 60%, and 85% of the
selected ascent. Crossing a threshold while playing triggers one short,
low-volume horn swell. A threshold fires once per launch; relaunch clears all
four.

Earth rotation remains continuous but quiet. Its pulse rate follows the spin
slider, so the relationship between rotation and sound stays educational. The
object has no continuous noise generator.

## Architecture

Retain the current `audio.js` event-driven architecture. Remove the noise buffer,
buffer source, movement filter, and movement gain nodes. Add milestone tracking
inside the audio engine and a pure threshold helper in `audio-mapping.js` for
deterministic tests.

## Error handling and accessibility

The existing explicit enable, mute, volume, browser-autoplay handling, and
silent fallback remain unchanged. No audio files, microphone access, or new
dependencies are introduced.

## Testing

Unit tests verify milestone crossings, one-time firing, relaunch reset, and the
absence of movement-noise parameters. Browser verification confirms no constant
hiss, preserved control cues, spin-responsive ritual pulse, milestone swells,
pause/relaunch behavior, and successful recording.
