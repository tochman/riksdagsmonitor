/**
 * @module scripts/newsroom/run-log/redact
 * @description Replaces every value that holds a secret with `[redacted]`
 * before it is written to `run-log.json`, `call-journal.jsonl`,
 * `run-log.error.json` or the console (NFR4.2, BR3.4). The exact API key is
 * handed in once by `claude/client.ts` through {@link setRedactionSecret}, so
 * no other module reads the environment variable. `publish/push.ts` hands in
 * the GitHub token the same way.
 */

/** The text that replaces a value holding a secret. */
export const REDACTED = '[redacted]';

const KEY_PATTERN = /sk-ant-/;

let secrets: readonly string[] = [];

/**
 * Sets the exact texts to redact, in place of those set before; `undefined`
 * and '' are left out, so a call with only these clears the list. The publish
 * job needs several, because its token is also sent in an encoded form.
 */
export function setRedactionSecret(...values: readonly (string | undefined)[]): void {
  secrets = values.filter((value) => value !== undefined && value !== '') as string[];
}

/** Returns `[redacted]` when the text holds a secret, else the text. */
export function redactString(text: string): string {
  if (KEY_PATTERN.test(text)) return REDACTED;
  if (secrets.some((secret) => text.includes(secret))) return REDACTED;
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
