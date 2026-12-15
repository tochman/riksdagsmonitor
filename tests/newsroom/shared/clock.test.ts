/**
 * @module tests/newsroom/shared/clock
 * @description The injected clock behind deadlines, backoff and abort timers
 * (U1 NFR2.1 to NFR2.3): the real clock and the test clock.
 */

import { describe, expect, it } from 'vitest';

import { TestClock, isoNow, systemClock } from '../../../scripts/newsroom/shared/clock.js';

describe('systemClock', () => {
  it('reads the real time', () => {
    const before = Date.now();
    expect(systemClock.now()).toBeGreaterThanOrEqual(before);
  });

  it('sleeps and fires a timer in real time', async () => {
    let fired = false;
    systemClock.setTimer(() => {
      fired = true;
    }, 1);
    await systemClock.sleep(20);
    expect(fired).toBe(true);
  });

  it('cancels a timer, and cancelling twice does nothing', async () => {
    let fired = false;
    const handle = systemClock.setTimer(() => {
      fired = true;
    }, 5);
    systemClock.clearTimer(handle);
    systemClock.clearTimer(handle);
    await systemClock.sleep(20);
    expect(fired).toBe(false);
  });
});

describe('TestClock', () => {
  it('starts at a fixed time and formats it', () => {
    const clock = new TestClock();
    expect(isoNow(clock)).toBe('2026-12-14T06:00:00.000Z');
  });

  it('fires due timers in time order when advanced, and not before', async () => {
    const clock = new TestClock(0);
    const fired: string[] = [];
    clock.setTimer(() => fired.push('late'), 200);
    clock.setTimer(() => fired.push('early'), 100);
    await clock.advance(99);
    expect(fired).toEqual([]);
    await clock.advance(150);
    expect(fired).toEqual(['early', 'late']);
    expect(clock.now()).toBe(249);
    expect(clock.pendingTimers).toBe(0);
  });

  it('records sleeps and settles a promise by jumping to the next timer', async () => {
    const clock = new TestClock(0);
    const done = clock.run(clock.sleep(5_000).then(() => clock.now()));
    await expect(done).resolves.toBe(5_000);
    expect(clock.sleeps).toEqual([5_000]);
  });

  it('fires timers due at the same moment in the order they were set', async () => {
    const clock = new TestClock(0);
    const fired: number[] = [];
    clock.setTimer(() => fired.push(1), 50);
    clock.setTimer(() => fired.push(2), 50);
    await clock.advance(50);
    expect(fired).toEqual([1, 2]);
  });

  it('jumps to the soonest timer first, whatever order they were set in', async () => {
    const clock = new TestClock(0);
    const order: number[] = [];
    clock.setTimer(() => order.push(clock.now()), 300);
    const done = clock.run(clock.sleep(100).then(() => order.push(clock.now())));
    await done;
    expect(order).toEqual([100]);
    expect(clock.now()).toBe(100);
  });

  it('fails a run whose promise is pending with no timer left', async () => {
    const clock = new TestClock(0);
    await expect(clock.run(new Promise(() => undefined))).rejects.toThrow(/no timer left/);
  });
});
