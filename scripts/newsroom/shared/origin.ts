/**
 * @module scripts/newsroom/shared/origin
 * @description Whether a job used the real outside services. The factories
 * of the real clients carry `origin: 'live'`; collect and analyse write the
 * mark into the run log as soon as it is open, and publish refuses articles
 * that came from anything else. A factory without the property counts as a
 * stand-in, so a test double that forgets to say so is never published.
 */

/** `live`: the real services. `stand-in`: anything else. */
export type Origin = 'live' | 'stand-in';

/** The mark for a factory's `origin` property, which may be missing. */
export function originOf(value: string | undefined): Origin {
  return value === 'live' ? 'live' : 'stand-in';
}
