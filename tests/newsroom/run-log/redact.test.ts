/**
 * @module tests/newsroom/run-log/redact
 * @description Secret redaction before any write (U1 NFR4.2, BR3.4).
 */

import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  REDACTED,
  redact,
  redactString,
  safeConsole,
  setRedactionSecret,
} from '../../../scripts/newsroom/run-log/redact.js';
import { FAKE_KEY } from '../helpers.js';

afterEach(() => {
  setRedactionSecret(undefined);
});

describe('redactString', () => {
  it('replaces a string holding an sk-ant- key', () => {
    expect(redactString(`header x-api-key: ${FAKE_KEY}`)).toBe(REDACTED);
  });

  it('replaces a string holding the exact key, even without the sk-ant- prefix', () => {
    setRedactionSecret('custom-secret-value-1234');
    expect(redactString('token=custom-secret-value-1234;')).toBe(REDACTED);
  });

  it('replaces a string holding any one of several secrets', () => {
    setRedactionSecret('first-secret', undefined, '', 'second-secret');
    expect(redactString('a first-secret b')).toBe(REDACTED);
    expect(redactString('a second-secret b')).toBe(REDACTED);
    expect(redactString('neither')).toBe('neither');
    setRedactionSecret('third-secret');
    expect(redactString('a first-secret b')).toBe('a first-secret b');
  });

  it('leaves other strings unchanged', () => {
    expect(redactString('rate_limit_error')).toBe('rate_limit_error');
    expect(redactString('')).toBe('');
  });

  it('ignores an empty secret', () => {
    setRedactionSecret('');
    expect(redactString('anything')).toBe('anything');
  });
});

describe('redact', () => {
  it('redacts strings in nested objects and arrays and keeps other values', () => {
    const input = {
      outcome: 'api-error',
      count: 3,
      ok: false,
      missing: null,
      nested: { errorType: `boom ${FAKE_KEY}`, list: ['fine', `${FAKE_KEY}`, 7] },
    };
    expect(redact(input)).toEqual({
      outcome: 'api-error',
      count: 3,
      ok: false,
      missing: null,
      nested: { errorType: REDACTED, list: ['fine', REDACTED, 7] },
    });
  });

  it('redacts a plain string', () => {
    expect(redact(FAKE_KEY)).toBe(REDACTED);
  });

  it('does not change the value it was given', () => {
    const input = { errorType: FAKE_KEY };
    redact(input);
    expect(input.errorType).toBe(FAKE_KEY);
  });
});

describe('safeConsole', () => {
  it('prints redacted lines only', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    safeConsole.info(`calling with ${FAKE_KEY}`);
    safeConsole.error('count-failed');
    expect(log).toHaveBeenCalledWith(REDACTED);
    expect(error).toHaveBeenCalledWith('count-failed');
  });
});
