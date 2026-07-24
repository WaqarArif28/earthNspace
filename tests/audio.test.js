import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cueForAction,
  getCrossedMilestones,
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
  assert.equal(result.hoverGain, 0);
  assert.ok(Number.isFinite(result.earthToneHz));
});

test('audio mapping has no continuous movement-noise parameters', () => {
  const result = mapSnapshotToAudio({
    spinMultiplier: 1,
    mode: 'inertia',
  }, true);

  assert.equal('movementGain' in result, false);
  assert.equal('movementFilterHz' in result, false);
});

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
  assert.ok(powered.engineToneHz >= 55 && powered.engineToneHz <= 130);
});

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
  assert.deepEqual(cueForAction('ignite', true), {
    name: 'ignite',
    minimumGapMs: 250,
  });
  assert.deepEqual(cueForAction('land', true), {
    name: 'landing',
    minimumGapMs: 250,
  });
  assert.deepEqual(
    cueForAction('touchdown', {
      contactClassification: 'catastrophic',
    }),
    {
      name: 'impact-heavy',
      minimumGapMs: 400,
    },
  );
});
