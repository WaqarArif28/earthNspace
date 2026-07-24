import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_ENGINE_ACCEL_MPS2,
  MAX_SIMULATION_RADIUS_M,
  createFlightState,
  hoverThrottle,
  igniteFlight,
  radialAcceleration,
  requestLanding,
  stepFlight,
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

test('landing guidance arrests ascent and remains acceleration bounded', () => {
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
