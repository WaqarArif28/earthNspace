import test from 'node:test';
import assert from 'node:assert/strict';
import {
  haversineDistanceM,
  landingCoordinates,
  landingDirection,
  nearestReferenceCity,
  wrapLongitudeDeg,
} from '../geography.js';

test('longitude wraps into the signed half-open interval', () => {
  assert.equal(wrapLongitudeDeg(181), -179);
  assert.equal(wrapLongitudeDeg(-181), 179);
  assert.equal(wrapLongitudeDeg(180), -180);
});

test('distance and direction handle the date line', () => {
  const distance = haversineDistanceM(
    { latitudeDeg: 0, longitudeDeg: 179 },
    { latitudeDeg: 0, longitudeDeg: -179 },
  );
  assert.ok(distance > 220_000 && distance < 223_000);
  assert.equal(landingDirection(179, -179), 'east');
});

test('touchdown longitude combines inertial and Earth angles', () => {
  const result = landingCoordinates({
    latitudeDeg: 51.48,
    launchLongitudeDeg: 0,
    objectAngleRad: 0.1,
    earthAngleRad: 0.3,
  });
  assert.equal(result.latitudeDeg, 51.48);
  assert.ok(result.longitudeDeg < -11 && result.longitudeDeg > -12);
});

test('Greenwich resolves to London as the nearest reference city', () => {
  const result = nearestReferenceCity({
    latitudeDeg: 51.48,
    longitudeDeg: 0,
  });
  assert.equal(result.name, 'London');
  assert.ok(result.distanceM < 20_000);
});
