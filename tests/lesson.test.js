import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INFO_CONTENT,
  LESSON_STAGES,
  getLessonView,
} from '../lesson.js';

const snapshot = {
  mode: 'inertia',
  latitudeDeg: 35,
  altitudeM: 100_000,
  radiusM: 6_478_137,
  spinMultiplier: 1,
  omegaRadS: 7.2921159e-5,
  groundSpeedMps: 380.9,
  syncSpeedMps: 386.9,
  objectSpeedMps: 380.9,
  landingRelativeSpeedMps: 0,
  gravityMps2: 9.5,
  driftDeg: 0,
  phase: 'flying',
  throttle: 0.4,
  hoverThrottle: 0.327,
  verticalSpeedMps: 500,
  verticalAccelerationMps2: 2.2,
  touchdownVerticalSpeedMps: 0,
  combinedContactSpeedMps: 0,
  contactClassification: 'controlled',
};

test('lesson contains the approved six-stage teaching sequence', () => {
  assert.equal(LESSON_STAGES.length, 6);
  assert.deepEqual(
    LESSON_STAGES.map(stage => stage.key),
    ['ground-speed', 'inertia', 'altitude', 'gravity', 'hover', 'landing'],
  );
});

test('each lesson stage renders formula, symbols, substitution, result, and meaning', () => {
  for (let index = 0; index < LESSON_STAGES.length; index += 1) {
    const view = getLessonView(index, snapshot);
    assert.ok(view.formula.length > 2);
    assert.ok(view.symbols.length >= 2);
    assert.match(view.substitution, /=/);
    assert.ok(view.result.length > 3);
    assert.ok(view.meaning.length > 15);
  }
});

test('landing stage distinguishes inertial and powered-hover outcomes', () => {
  const inertia = getLessonView(5, snapshot);
  const hover = getLessonView(5, {
    ...snapshot,
    mode: 'hover',
    objectSpeedMps: 0,
    landingRelativeSpeedMps: snapshot.groundSpeedMps,
    driftDeg: 12.5,
  });
  assert.match(inertia.meaning, /near the launch region/i);
  assert.match(hover.meaning, /match the destination ground speed/i);
});

test('powered flight information explains thrust, coordinates, and limitations', () => {
  for (const key of [
    'longitude',
    'launch-speed',
    'throttle',
    'hover-throttle',
    'vertical-speed',
    'contact-speed',
    'landing-result',
  ]) {
    assert.ok(INFO_CONTENT[key], `missing information for ${key}`);
  }
  assert.match(INFO_CONTENT.throttle.body, /GM\s*\/\s*r²/i);
  assert.match(
    INFO_CONTENT['landing-result'].body,
    /atmosphere.*wind.*fuel/i,
  );
});

test('landed lesson solves combined vertical and sideways contact speed', () => {
  const view = getLessonView(5, {
    ...snapshot,
    phase: 'landed',
    mode: 'hover',
    touchdownVerticalSpeedMps: 4,
    landingRelativeSpeedMps: 381,
    combinedContactSpeedMps: 381.02,
    contactClassification: 'catastrophic',
  });
  assert.match(view.formula, /√/);
  assert.match(view.substitution, /4.*381/);
  assert.match(view.result, /catastrophic/i);
});
