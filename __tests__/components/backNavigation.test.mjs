import { test } from 'node:test';
import assert, { strictEqual } from 'node:assert/strict';
import { createBackNavigationHandler } from '../../utils/navigation.js';

test('createBackNavigationHandler returns a callable handler that invokes router.back', () => {
  let called = 0;
  const router = { back: () => called++ };

  const handler = createBackNavigationHandler(router);
  handler();

  strictEqual(called, 1);
});

test('createBackNavigationHandler throws when router.back is not a function', () => {
  assert.throws(() => createBackNavigationHandler({}), {
    name: 'TypeError',
  });
  assert.throws(() => createBackNavigationHandler(null), {
    name: 'TypeError',
  });
});
