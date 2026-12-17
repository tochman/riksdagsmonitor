/**
 * @module scripts/newsroom/analyse/seats
 * @description Which groups of parties have a majority (US-0207). Models add
 * two sums right and then claim something about all of them, so this is worked
 * out from the official result and sent to everybody who writes or checks an
 * election article. Pure functions only.
 */

import type { PartyResult, ResultSummary } from '../bundle/types.js';

/** Largest text: eight parties, as in the Riksdag, have at most 70 groups. */
export const MAX_SEAT_CHARS = 1_600;

/** The number of groups doubles with every party, so a result with more than this is not counted. */
const MAX_PARTIES = 10;

/** Parties that have a majority together, and lose it without any one of them. */
export interface SeatGroup {
  /** The largest first. */
  parties: string[];
  seats: number;
}

/** Every smallest group with a majority: those of the fewest parties first, then the largest. */
export function majorityGroups(results: readonly Pick<PartyResult, 'party' | 'seats'>[]): { total: number; majority: number; groups: SeatGroup[] } {
  const parties = results.filter(({ seats }) => seats > 0).sort((a, b) => b.seats - a.seats);
  const total = parties.reduce((sum, { seats }) => sum + seats, 0);
  const majority = Math.floor(total / 2) + 1;
  const groups: SeatGroup[] = [];
  // The largest parties are added first, so a group that has just reached the majority needs every one of its parties.
  const add = (group: SeatGroup, from: number): void => {
    for (let index = from; index < parties.length; index += 1) {
      const { party, seats } = parties[index];
      const next = { parties: [...group.parties, party], seats: group.seats + seats };
      if (next.seats >= majority) groups.push(next);
      else add(next, index + 1);
    }
  };
  if (total > 0) add({ parties: [], seats: 0 }, 0);
  return { total, majority, groups: groups.sort((a, b) => a.parties.length - b.parties.length || b.seats - a.seats) };
}

/** The groups as everybody is sent them, or undefined when there is no result to count or too much to send. */
export function seatText(summary: ResultSummary | undefined): string | undefined {
  const parties = (summary?.parties ?? []).filter(({ seats }) => seats > 0);
  if (parties.length === 0 || parties.length > MAX_PARTIES) return undefined;
  const { total, majority, groups } = majorityGroups(parties);
  const fewest = groups[0].parties.length;
  const text = [
    `Worked out by a program from the official result: ${total} seats, so ${majority} are a majority.`,
    `It takes at least ${fewest} ${fewest === 1 ? 'party' : 'parties'} to reach it. These are all the smallest groups that do, with their seats. Each falls short without any one of its parties, and a group that holds none of them has no majority.`,
    groups.map(({ parties, seats }) => `${parties.join('+')} ${seats}`).join(', '),
  ].join('\n');
  return text.length > MAX_SEAT_CHARS ? undefined : text;
}
