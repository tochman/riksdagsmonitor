/**
 * @module tests/newsroom/review/claims
 * @description Finding the sentences that leave no room for an exception
 * (US-0209), so that the source reviewer has to answer for each of them.
 */

import { describe, expect, it } from 'vitest';

import { MAX_CLAIMS, absoluteClaims } from '../../../scripts/newsroom/review/claims.js';

describe('the absolute claims of an article', () => {
  it.each([
    'The election left no group of fewer than four parties with a majority.',
    'Every major vote this autumn was recorded by party.',
    'Any forecast therefore rests on two votes only.',
    'Nothing in the documents points to this.',
    'All 25 C members voted yes.',
    'None of the parties explained its vote.',
    'SD never voted against the budget.',
    'She was approved although 158 voted no, because no majority was against.',
  ])('hold "%s"', (sentence) => {
    expect(absoluteClaims(`# Title\n\nThe vote was close. ${sentence} It ended there.`)).toEqual([sentence]);
  });

  it.each([
    'Seven members voted no and two abstained.',
    'She got 25 yes and 324 no (HE0913).',
    'The rule counts the no votes.',
    'A no vote would end the pattern.',
    'Cases are found late or not at all.',
    'The overall result stands.',
  ])('leave out "%s"', (sentence) => {
    expect(absoluteClaims(sentence)).toEqual([]);
  });

  it('are read from headings, lists and the cells of a table, each once and without the marks around it', () => {
    const text = '# No party has a majority\n\n- Only V was against.\n\n| Sign | When |\n|---|---|\n| A new budget | No date given |\n| A new vote | No date given |\n\n**Every** vote counts.\n\n**Legal.** The rule counts only one side.';
    expect(absoluteClaims(text)).toEqual(['No party has a majority', 'Only V was against.', 'No date given', '**Every** vote counts.', 'The rule counts only one side.']);
  });

  it('are not read from what the website adds to every article', () => {
    const text = '## What Happened\n\n<!-- source: all.md -->\n\nOnly V was against.\n\n## Reader Intelligence Guide\n\nAll lenses.\n\n## Key Findings\n\nNo party agreed.\n\n## Article Sources\n\nEvery file.';
    expect(absoluteClaims(text)).toEqual(['Only V was against.', 'No party agreed.']);
  });

  it('end at the largest number that one review can answer', () => {
    const text = Array.from({ length: MAX_CLAIMS + 5 }, (_, index) => `Every vote in round ${index} was recorded.`).join('\n\n');
    expect(absoluteClaims(text)).toHaveLength(MAX_CLAIMS);
  });
});
