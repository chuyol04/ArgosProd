// Run: node --experimental-strip-types --test tests/dateTimeUtils.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateWorkedHours,
  isInvalidTimeRange,
  isOvernightTimeRange,
} from '../src/lib/dateTimeUtils.ts';

test('calculates same-day and overnight worked hours', () => {
  assert.equal(calculateWorkedHours('08:00', '16:00'), 8);
  assert.equal(calculateWorkedHours('20:00', '08:00'), 12);
  assert.equal(calculateWorkedHours('14:30', '03:30'), 13);
});

test('keeps equal or malformed times invalid and identifies overnight shifts', () => {
  assert.equal(calculateWorkedHours('08:00', '08:00'), null);
  assert.equal(calculateWorkedHours('', '08:00'), null);
  assert.equal(calculateWorkedHours('25:00', '08:00'), null);
  assert.equal(isInvalidTimeRange('08:00', '08:00'), true);
  assert.equal(isInvalidTimeRange('20:00', '08:00'), false);
  assert.equal(isOvernightTimeRange('20:00', '08:00'), true);
  assert.equal(isOvernightTimeRange('08:00', '16:00'), false);
  assert.equal(isOvernightTimeRange('25:00', '08:00'), false);
});
