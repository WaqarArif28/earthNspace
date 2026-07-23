import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EARTH_RADIUS_M,
  EARTH_OMEGA_RAD_S,
  advanceObjectAngle,
  angularDriftDeg,
  buildPhysicsSnapshot,
  formatAcceleration,
  formatDistance,
  formatSpeed,
  gravityAtRadius,
  tangentialSpeed,
} from '../physics.js';

test('equatorial surface speed is about 465 m/s', () => {
  assert.ok(
    Math.abs(
      tangentialSpeed(EARTH_OMEGA_RAD_S, EARTH_RADIUS_M, 0) - 465.1,
    ) < 0.5,
  );
});

test('latitude reduces tangential speed and poles approach zero', () => {
  const equator = tangentialSpeed(EARTH_OMEGA_RAD_S, EARTH_RADIUS_M, 0);
  assert.ok(
    Math.abs(
      tangentialSpeed(EARTH_OMEGA_RAD_S, EARTH_RADIUS_M, 60) - equator / 2,
    ) < 0.5,
  );
  assert.ok(
    tangentialSpeed(EARTH_OMEGA_RAD_S, EARTH_RADIUS_M, 90) < 1e-10,
  );
});

test('gravity follows inverse square distance', () => {
  const surface = gravityAtRadius(EARTH_RADIUS_M);
  const doubleRadius = gravityAtRadius(EARTH_RADIUS_M * 2);
  assert.ok(Math.abs(doubleRadius - surface / 4) < 0.01);
});

test('drift wraps across a full turn', () => {
  assert.equal(
    angularDriftDeg(2 * Math.PI - 0.1, 0.1).toFixed(1),
    '11.5',
  );
});

test('snapshot exposes live equation operands and safe values', () => {
  const result = buildPhysicsSnapshot({
    latitudeDeg: 35,
    altitudeM: 100_000,
    spinMultiplier: 1,
    earthAngleRad: 1,
    objectAngleRad: 0.8,
    ascentProgress: 0.4,
    mode: 'inertia',
  });
  assert.equal(result.mode, 'inertia');
  assert.equal(result.ascentProgress, 0.4);
  assert.ok(Number.isFinite(result.groundSpeedMps));
  assert.ok(Number.isFinite(result.syncSpeedMps));
  assert.ok(Number.isFinite(result.gravityMps2));
});

test('mode changes retained speed and relative landing speed', () => {
  const shared = {
    latitudeDeg: 0,
    altitudeM: 100_000,
    spinMultiplier: 1,
    earthAngleRad: 0.5,
    objectAngleRad: 0.25,
  };
  const inertia = buildPhysicsSnapshot({ ...shared, mode: 'inertia' });
  const hover = buildPhysicsSnapshot({ ...shared, mode: 'hover' });

  assert.equal(inertia.objectSpeedMps, inertia.groundSpeedMps);
  assert.equal(inertia.landingRelativeSpeedMps, 0);
  assert.equal(hover.objectSpeedMps, 0);
  assert.equal(hover.landingRelativeSpeedMps, hover.groundSpeedMps);
});

test('retained linear speed produces less angular motion at altitude', () => {
  const surfaceAdvance = advanceObjectAngle({
    angleRad: 1,
    dtSeconds: 1,
    visualOmegaRadS: 0.2,
    visualSurfaceRadius: 5,
    visualObjectRadius: 5,
    mode: 'inertia',
  });
  const highAdvance = advanceObjectAngle({
    angleRad: 1,
    dtSeconds: 1,
    visualOmegaRadS: 0.2,
    visualSurfaceRadius: 5,
    visualObjectRadius: 10,
    mode: 'inertia',
  });
  const hoverAdvance = advanceObjectAngle({
    angleRad: 1,
    dtSeconds: 1,
    visualOmegaRadS: 0.2,
    visualSurfaceRadius: 5,
    visualObjectRadius: 10,
    mode: 'hover',
  });

  assert.equal(surfaceAdvance, 1.2);
  assert.equal(highAdvance, 1.1);
  assert.equal(hoverAdvance, 1);
});

test('formatters include understandable units', () => {
  assert.equal(formatSpeed(465.1), '465.1 m/s (1,674 km/h)');
  assert.equal(formatDistance(100_000), '100 km');
  assert.equal(formatAcceleration(9.80665), '9.81 m/s²');
});
