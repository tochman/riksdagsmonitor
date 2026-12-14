/**
 * @module scripts/newsroom/run-log/redact
 * @description Replaces every value that holds a secret with `[redacted]`
 * before it is written to `run-log.json`, `call-journal.jsonl`,
 * `run-log.error.json` or the console (NFR4.2, BR3.4). The exact API key is
 * handed in once by `claude/client.ts` through {@link setRedactionSecret}, so
 * no other module reads the environment variable.
 */

/** The text that replaces a value holding a secret. */
export const REDACTED = '[redacted]';

const KEY_PATTERN = /sk-ant-/;

let secret: string | undefined;

/** Sets the exact key to redact; `undefined` or '' clears it. */
export function setRedactionSecret(value: string | undefined): void {
  secret = value ? value : undefined;
}

/** Returns `[redacted]` when the text holds a secret, else the text. */
export function redactString(text: string): string {
  if (KEY_PATTERN.test(text)) return REDACTED;
  if (secret !== undefined && text.includes(secret)) return REDACTED;
  return text;
}

/** Returns a copy of `value` with every secret-holding string replaced. */
export function redact<T>(value: T): T {
  return redactValue(value) as T;
}

function redactValue(value: unknown): unknown {
  if (typeof value === 'string') return redactString(value);
  if (Array.isArray(value)) return value.map(redactValue);
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, redactValue(inner)]));
  }
  return value;
}

/** Console output for U1: every line is redacted before it is printed. */
export const safeConsole = {
  info(line: string): void {
    console.log(redactString(line));
  },
  error(line: string): void {
    console.error(redactString(line));
  },
};
