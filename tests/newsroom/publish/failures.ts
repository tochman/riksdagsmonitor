/**
 * @module tests/newsroom/publish/failures
 * @description Lets a test clock run while a promise fails. The error is
 * caught before the clock moves, so Node never sees it as unhandled.
 */

import type { TestClock } from '../../../scripts/newsroom/shared/clock.js';

/** The error a promise ends with. */
export async function failureOf(clock: TestClock, promise: Promise<unknown>): Promise<unknown> {
  const { error } = await clock.run(promise.then(() => ({ error: undefined }), (reason: unknown) => ({ error: reason })));
  if (error === undefined) throw new Error('the promise did not fail');
  return error;
}
