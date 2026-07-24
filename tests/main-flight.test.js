import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(
  new URL('../main.js', import.meta.url),
  'utf8',
);

test('main coordinates pure flight and geography modules', () => {
  assert.match(source, /from '\.\/flight\.js'/);
  assert.match(source, /from '\.\/geography\.js'/);
  assert.match(source, /window\.ignite\s*=/);
  assert.match(source, /window\.landNow\s*=/);
  assert.match(source, /landingMarker/);
});

test('touchdown renders coordinates, reference city, and consequences', () => {
  assert.match(source, /landingCoordinates/);
  assert.match(source, /nearestReferenceCity/);
  assert.match(source, /result-classification/);
  assert.match(source, /contactClassification/);
});
