import { test } from 'node:test';
import assert, { strictEqual } from 'node:assert/strict';
import {
  BASE_HOURS_PER_ASSOCIATE,
  calcAssocHours,
  sumRosterHours,
} from '../../src/utils/hours.js';

test('BASE_HOURS_PER_ASSOCIATE exposes the base hour constant', () => {
  strictEqual(BASE_HOURS_PER_ASSOCIATE, 6);
});

test('calcAssocHours returns base hours when no adjustments provided', () => {
  strictEqual(calcAssocHours({}), BASE_HOURS_PER_ASSOCIATE);
  strictEqual(calcAssocHours(), BASE_HOURS_PER_ASSOCIATE);
});

test('calcAssocHours applies increments and decrements', () => {
  const assoc = {
    earlyIn8: true,
    earlyIn830: true,
    earlyIn9: true,
    lc1: true,
    lc2: true,
    lc3: true,
    lc4: true,
  };
  const expected = parseFloat(
    (
      BASE_HOURS_PER_ASSOCIATE +
      2 +
      1.5 +
      1 -
      3.3 -
      1.5 -
      0.9 -
      0.3
    ).toFixed(2)
  );

  strictEqual(calcAssocHours(assoc), expected);
});

test('calcAssocHours clamps to zero for call outs or negative totals', () => {
  strictEqual(calcAssocHours({ callOut: true, earlyIn8: true }), 0);
  strictEqual(calcAssocHours({ nonStockFull: true, lc1: true }), 0);
});

test('sumRosterHours sums hours for rows with names and ignores blanks', () => {
  const rows = [
    { name: 'Alice', earlyIn8: true },
    { name: '   ' },
    { name: 'Bob', nonStockHalf: true },
  ];

  const expected =
    calcAssocHours({ earlyIn8: true }) + calcAssocHours({ nonStockHalf: true });

  strictEqual(sumRosterHours(rows), expected);
});

test('sumRosterHours handles missing or undefined rows gracefully', () => {
  strictEqual(sumRosterHours(), 0);
  strictEqual(sumRosterHours([undefined, { name: '' }]), 0);
});
