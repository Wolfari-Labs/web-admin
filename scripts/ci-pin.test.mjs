import assert from 'node:assert/strict';
import test from 'node:test';
import { backendRef } from './ci-pin.mjs';

test('defaults to main or accepts one full SHA from a standalone line', () => {
  const key = 'Wolfari-Backend-SHA';
  const sha = '1a'.repeat(20);
  assert.equal(backendRef(null), 'main');
  assert.equal(backendRef('A PR without any pin'), 'main');
  assert.equal(backendRef(`Title\r\n${key}: ${sha.toUpperCase()}\r\n`), sha);
  for (const bad of [
    'HEAD',
    '',
    '0'.repeat(40),
    'a'.repeat(39),
    `${sha}; command`,
    `${sha}\n${key}: ${sha}`,
  ])
    assert.throws(() => backendRef(`${key}: ${bad}`), /full commit SHA/);
});
