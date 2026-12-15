/**
 * @module scripts/newsroom/shared/clock
 * @description Injected clock for job deadlines, backoff waits and abort
 * timers (NFR2.1 to NFR2.3). Production code uses {@link systemClock}; tests
 * use {@link TestClock}, which moves time only when told to, so no test waits
 * in real time.
 */

/** An opaque timer handle returned by {@link Clock.setTimer}. */
export interface TimerHandle {
  readonly id: number;
}

/** The time source every U1 component takes. */
export interface Clock {
  /** Milliseconds since the epoch. */
  now(): number;
  /** Runs `callback` once after `ms` milliseconds. */
  setTimer(callback: () => void, ms: number): TimerHandle;
  /** Cancels a timer; cancelling a fired or unknown timer does nothing. */
  clearTimer(handle: TimerHandle): void;
  /** Resolves after `ms` milliseconds. */
  sleep(ms: number): Promise<void>;
}

/** Formats the clock's current time as an ISO 8601 string. */
export function isoNow(clock: Clock): string {
  return new Date(clock.now()).toISOString();
}

let systemTimerId = 0;
const systemTimers = new Map<number, ReturnType<typeof setTimeout>>();

/** The real clock, backed by `Date.now` and `setTimeout`. */
export const systemClock: Clock = {
  now: () => Date.now(),
  setTimer(callback, ms) {
    systemTimerId += 1;
    const id = systemTimerId;
    systemTimers.set(id, setTimeout(() => {
      systemTimers.delete(id);
      callback();
    }, ms));
    return { id };
  },
  clearTimer(handle) {
    const timer = systemTimers.get(handle.id);
    if (timer !== undefined) clearTimeout(timer);
    systemTimers.delete(handle.id);
  },
  sleep: (ms) => new Promise((resolve) => {
    setTimeout(resolve, ms);
  }),
};

interface PendingTimer {
  id: number;
  at: number;
  callback: () => void;
}

/** Lets pending promise callbacks run before the test clock moves on. */
function flushMicrotasks(): Promise<void> {
  return new Promise((resolve) => {
    setImmediate(resolve);
  });
}

/** A clock that moves only when a test advances it. */
export class TestClock implements Clock {
  /** Every sleep requested, in milliseconds, in order. */
  readonly sleeps: number[] = [];
  private current: number;
  private nextId = 0;
  private timers: PendingTimer[] = [];

  constructor(start: number = Date.parse('2026-12-14T06:00:00.000Z')) {
    this.current = start;
  }

  now(): number {
    return this.current;
  }

  /** Sets the time without firing timers. */
  setNow(time: number): void {
    this.current = time;
  }

  setTimer(callback: () => void, ms: number): TimerHandle {
    this.nextId += 1;
    this.timers.push({ id: this.nextId, at: this.current + ms, callback });
    return { id: this.nextId };
  }

  clearTimer(handle: TimerHandle): void {
    this.timers = this.timers.filter((timer) => timer.id !== handle.id);
  }

  sleep(ms: number): Promise<void> {
    this.sleeps.push(ms);
    return new Promise((resolve) => {
      this.setTimer(resolve, ms);
    });
  }

  /** The number of timers not yet fired. */
  get pendingTimers(): number {
    return this.timers.length;
  }

  /** Moves time forward by `ms`, firing every timer due on the way. */
  async advance(ms: number): Promise<void> {
    const target = this.current + ms;
    await flushMicrotasks();
    for (let timer = this.nextDue(target); timer; timer = this.nextDue(target)) {
      this.current = timer.at;
      this.timers = this.timers.filter((pending) => pending.id !== timer.id);
      timer.callback();
      await flushMicrotasks();
    }
    this.current = target;
  }

  /**
   * Settles `promise`, jumping to each next timer while it is pending.
   * Fails when the promise is still pending and no timer is left.
   */
  async run<T>(promise: Promise<T>): Promise<T> {
    let settled = false;
    const watched = promise.finally(() => {
      settled = true;
    });
    await flushMicrotasks();
    while (!settled) {
      const next = this.timers.reduce<PendingTimer | undefined>((soonest, timer) => (
        soonest === undefined || timer.at < soonest.at ? timer : soonest
      ), undefined);
      if (next === undefined) throw new Error('TestClock.run: promise pending with no timer left');
      await this.advance(next.at - this.current);
    }
    return watched;
  }

  private nextDue(target: number): PendingTimer | undefined {
    return this.timers
      .filter((timer) => timer.at <= target)
      .sort((a, b) => a.at - b.at || a.id - b.id)[0];
  }
}
