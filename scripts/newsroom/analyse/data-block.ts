/**
 * @module scripts/newsroom/analyse/data-block
 * @description Puts text that did not come from this code between marker
 * lines in a request (US-0207, U4: BR1.3, NFR4.1). Documents and replies may
 * hold anything, so a line that could be read as a marker gets a backslash.
 * This is the only place that writes the markers.
 */

/** Everything a reader may take for the end of a line. */
const LINE_BREAK = /\r\n|[\r\v\f\x85\p{Zl}\p{Zp}]/gu;

/** `<<<` as the first thing a reader sees in a line, with only spaces and invisible characters before it. */
const MARKER_LIKE = /^[\s\p{Z}\p{C}\p{Default_Ignorable_Code_Point}]*<<</u;

/** The text between `<<<name>>>` and `<<<END name>>>`; no line in it can end the block. */
export function dataBlock(name: string, text: string): string {
  const lines = text.replace(LINE_BREAK, '\n').split('\n').map((line) => (MARKER_LIKE.test(line) ? `\\${line}` : line));
  return `<<<${name}>>>\n${lines.join('\n')}\n<<<END ${name}>>>`;
}
