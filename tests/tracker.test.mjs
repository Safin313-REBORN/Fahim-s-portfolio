import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { buildAngleLut, normalizeAngle, shortestAngleDiff } from '../src/trackerMath.js';

test('normalizeAngle wraps negative and >=360 angles cleanly', () => {
  assert.equal(normalizeAngle(-90), 270);
  assert.equal(normalizeAngle(450), 90);
  assert.equal(normalizeAngle(360), 0);
});

test('shortestAngleDiff takes shortest path across 0/360 seam', () => {
  assert.equal(shortestAngleDiff(350, 10), 20);
  assert.equal(shortestAngleDiff(10, 350), -20);
});

test('frames.json manifest is valid and 0.5-deg LUT maps all 720 steps', () => {
  const manifestPath = path.resolve('public/frames/frames.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.ok(manifest.frames.length >= 100, 'Expected >=100 circle frames');
  assert.equal(manifest.bgColor, '#E39E17');

  const lut = buildAngleLut(manifest.frames);
  assert.equal(lut.length, 720);
  for (const idx of lut) {
    assert.ok(idx >= 0 && idx < manifest.frames.length);
  }
});
