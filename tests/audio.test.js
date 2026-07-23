import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cueForAction,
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
  assert.ok(
    result.movementFilterHz >= 280 &&
    result.movementFilterHz <= 1450,
  );
  assert.ok(result.hoverGain >= 0 && result.hoverGain <= 0.026);
});

test('paused simulation fades motion voices but keeps valid frequencies', () => {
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

test('actions map to restrained named cue families', () => {
  assert.deepEqual(cueForAction('mode', 'hover'), {
    name: 'hover',
    minimumGapMs: 120,
  });
  assert.deepEqual(
    cueForAction('parameter', { name: 'spinMultiplier' }),
    {
      name: 'parameter',
      minimumGapMs: 70,
    },
  );
  assert.deepEqual(cueForAction('relaunch', true), {
    name: 'launch',
    minimumGapMs: 250,
  });
  assert.deepEqual(cueForAction('lesson', 'open'), {
    name: 'lesson-open',
    minimumGapMs: 160,
  });
});
