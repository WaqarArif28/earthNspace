import test from 'node:test';
import assert from 'node:assert/strict';
import { getRealEarthDefaults } from '../defaults.js';

test('real Earth defaults restore physical values and preserve scenario choices', () => {
  const result = getRealEarthDefaults({
    mode: 'hover',
    omegaMult: 4,
    playing: false,
    latDeg: -22,
    maxAltMult: 5,
    showTrail: false,
  });

  assert.equal(result.mode, 'inertia');
  assert.equal(result.omegaMult, 1);
  assert.equal(result.playing, true);
  assert.equal(result.latDeg, -22);
  assert.equal(result.maxAltMult, 5);
  assert.equal(result.showTrail, false);
});
