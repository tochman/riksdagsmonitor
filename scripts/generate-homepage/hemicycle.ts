/**
 * @module Infrastructure/GenerateHomepage/Hemicycle
 * @description The homepage hemicycle (HomePage, U4, US2.2): the 349 seats
 * of the Riksdag drawn as an inline SVG in nine rows, coloured by party,
 * plus the text alternative that names every party with its seats.
 *
 * Pure string building, so the drawing is written into `index.html` at
 * build time and needs no script in the browser. The seat layout follows
 * the Direction A mock-up (`canvas/Main.dc.html`): seats are shared out
 * over nine arcs in proportion to each arc's radius, then coloured in
 * seating order from the left end of the chamber to the right.
 *
 * The SVG is `role="img"` and takes its accessible name from the seat
 * summary paragraph (`aria-labelledby`), whose party names carry their
 * `data-i18n` keys so the browser reads it in the interface language
 * (AC2.2.2). Colours are presentation attributes, not inline styles.
 *
 * U3 of the US-0405 design overhaul (US1.6 AC1.6.2, board `A-Home-Dark`)
 * adds the total with the word "seats" under the arc, and the seat list
 * beside the drawing (`renderSeatKey`): a heading that names the term, then
 * every share in seating order with a decorative colour dot, its name, its
 * share of the chamber and its seats, so a colour is never the only clue.
 * A party with seats but no name or colour fails with `SeatDataError`
 * rather than being drawn as an independent.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { escapeHtml } from '../html-utils.js';
import { LIGHT_THEME_COLORS } from '../../src/browser/shared/theme.js';
import { PARTY_NAMES, SeatDataError, type SeatShare, type SeatSplit } from './seats.js';

/** One seat's place on the drawing. */
export interface SeatPoint {
  readonly x: number;
  readonly y: number;
  /** Radians from the right end (0) to the left end (π) of the arc. */
  readonly angle: number;
  /** 0 is the innermost row. */
  readonly row: number;
}

const ROWS = 9;
const INNER_RADIUS = 150;
const ROW_GAP = 26;
const CENTRE_X = 410;
const CENTRE_Y = 360;
const SEAT_RADIUS = 7.2;
/**
 * Room under the arc for the total and its label, as on the board, and 10
 * above it, so the outer row's top seats (centre 2, radius 7.2) are not cut off.
 */
const VIEW_BOX = '0 -10 820 440';
const TOTAL_Y = 400;
const UNIT_Y = 424;

/** Seat colour for members without a party (dark grey, distinct from the vacant outline). */
const INDEPENDENT_COLOUR = '#5b6472';

function round(value: number): number {
  return Math.round(value * 10) / 10;
}

/** Seats per row, in proportion to each row's radius; the remainder goes to the outer rows. */
function seatsPerRow(total: number, rows: number): number[] {
  const radii = Array.from({ length: rows }, (_, i) => INNER_RADIUS + i * ROW_GAP);
  const sum = radii.reduce((a, b) => a + b, 0);
  const counts = radii.map((r) => Math.floor((total * r) / sum));
  let left = total - counts.reduce((a, b) => a + b, 0);
  for (let i = rows - 1; left > 0; i = (i - 1 + rows) % rows, left--) counts[i]!++;
  return counts;
}

/** Where every seat goes, ordered from the left end of the arc to the right. */
export function seatPositions(total: number, rows: number = ROWS): SeatPoint[] {
  const points: SeatPoint[] = [];
  seatsPerRow(total, rows).forEach((count, row) => {
    const radius = INNER_RADIUS + row * ROW_GAP;
    for (let k = 0; k < count; k++) {
      const angle = count === 1 ? Math.PI / 2 : Math.PI - (Math.PI * k) / (count - 1);
      points.push({
        x: round(CENTRE_X + radius * Math.cos(angle)),
        y: round(CENTRE_Y - radius * Math.sin(angle)),
        angle,
        row,
      });
    }
  });
  return points.sort((p, q) => q.angle - p.angle);
}

/**
 * Fail when a party in the split has no name or colour: it would be drawn
 * in the independents' grey under its bare code, a wrong chamber. A new
 * party needs its colour in `src/browser/shared/theme.ts`, its name in
 * `PARTY_NAMES` and its `home.parties.<code>` text before it is drawn.
 */
function assertKnownParties(split: SeatSplit): void {
  const unknown = split.shares
    .filter((share) => share.kind === 'party' && (!PARTY_NAMES[share.code] || !LIGHT_THEME_COLORS.parties[share.code]))
    .map((share) => `${share.code} (${share.seats} seats)`);
  if (unknown.length > 0) {
    throw new SeatDataError(`The seat data has parties without a name or colour: ${unknown.join(', ')}. Add them before drawing the chamber.`);
  }
}

function seatFill(share: SeatShare): string {
  if (share.kind === 'vacant') return 'none';
  if (share.kind === 'independent') return INDEPENDENT_COLOUR;
  return LIGHT_THEME_COLORS.parties[share.code]!;
}

function seatClass(share: SeatShare): string {
  return share.kind === 'vacant' ? 'rm-seat rm-seat--vacant' : `rm-seat rm-seat--${share.kind}`;
}

/**
 * The hemicycle as an inline SVG image named by the seat summary with id
 * `summaryId`, with the total and the word "seats" under the arc.
 */
export function renderHemicycle(split: SeatSplit, opts: { readonly summaryId: string }): string {
  assertKnownParties(split);
  const points = seatPositions(split.total);
  const circles: string[] = [];
  let next = 0;
  for (const share of split.shares) {
    const fill = seatFill(share);
    const cls = seatClass(share);
    for (let i = 0; i < share.seats; i++) {
      const p = points[next++]!;
      circles.push(`<circle cx="${p.x}" cy="${p.y}" r="${SEAT_RADIUS}" fill="${fill}" data-seat="${escapeHtml(share.code)}" class="${cls}"></circle>`);
    }
  }
  return `<svg class="rm-hemicycle" viewBox="${VIEW_BOX}" role="img" aria-labelledby="${escapeHtml(opts.summaryId)}" focusable="false">
${circles.join('\n')}
<text class="rm-hemicycle-total" x="${CENTRE_X}" y="${TOTAL_Y}" text-anchor="middle">${split.total}</text>
<text class="rm-hemicycle-unit" x="${CENTRE_X}" y="${UNIT_Y}" text-anchor="middle" data-i18n="home.seats.unit">seats</text>
</svg>`;
}

/** The label of a share: its text key and English text. */
export function shareLabel(share: SeatShare): { readonly key: string; readonly text: string; readonly code: string | null } {
  if (share.kind === 'vacant') return { key: 'home.seats.vacant', text: 'Vacant', code: null };
  if (share.kind === 'independent') return { key: 'home.seats.independent', text: 'Independent', code: null };
  return { key: `home.parties.${share.code}`, text: PARTY_NAMES[share.code] ?? share.code, code: share.code };
}

/** A share's name as markup: the translatable name, then the party code when it has one. */
export function shareNameHtml(share: SeatShare): string {
  const label = shareLabel(share);
  const name = `<span data-i18n="${escapeHtml(label.key)}">${escapeHtml(label.text)}</span>`;
  return label.code ? `${name} <span class="rm-ltr" dir="ltr">(${escapeHtml(label.code)})</span>` : name;
}

/** A share of the chamber as a percentage with one decimal, e.g. `30.4%`. */
export function seatSharePercent(seats: number, total: number): string {
  return `${((seats / total) * 100).toFixed(1)}%`;
}

/** The colour dot before a name in the seat list; decorative, the name and number carry the meaning. */
function seatSwatch(share: SeatShare): string {
  const fill = seatFill(share);
  const vacant = share.kind === 'vacant' ? ' class="rm-seat--vacant"' : '';
  return `<svg class="rm-seat-swatch" viewBox="0 0 14 14" width="14" height="14" aria-hidden="true" focusable="false"><circle cx="7" cy="7" r="6" fill="${fill}"${vacant}></circle></svg>`;
}

/**
 * The seat list beside the hemicycle (AC1.6.2): every share in seating
 * order with its colour, name, share of the chamber and seats. The seats
 * come last, so the list reads as name, then number.
 */
export function renderSeatList(split: SeatSplit): string {
  assertKnownParties(split);
  const items = split.shares
    .map((share) => `          <li class="rm-seat-item rm-seat-item--${share.kind}" data-seat-party="${escapeHtml(share.code)}">${seatSwatch(share)} <span class="rm-seat-name">${shareNameHtml(share)}</span> <span class="rm-seat-share">${seatSharePercent(share.seats, split.total)}</span> <span class="rm-seat-count">${share.seats}</span></li>`)
    .join('\n');
  return `        <ul class="rm-seat-list" role="list">\n${items}\n        </ul>`;
}

/** The seat list with its heading, which names the term (`2022–2026`). */
export function renderSeatKey(split: SeatSplit, opts: { readonly term: string; readonly headingId: string }): string {
  return `        <h2 id="${escapeHtml(opts.headingId)}"><span data-i18n="home.seats.caption">Seats by party</span> <span class="rm-ltr" dir="ltr">${escapeHtml(opts.term)}</span></h2>
${renderSeatList(split)}`;
}

/**
 * The text alternative of the hemicycle (AC2.2.2): one sentence naming every
 * party, the independents and any vacant seats with their numbers. Visually
 * hidden; the seat list beside the drawing shows the same numbers.
 */
export function renderSeatSummary(split: SeatSplit, opts: { readonly id: string }): string {
  const parts = split.shares.map((share) => `${shareNameHtml(share)} ${share.seats}`).join(', ');
  return `<p id="${escapeHtml(opts.id)}" class="rm-visually-hidden"><span data-i18n="home.seats.summary">The ${split.total} seats of the Riksdag, by party:</span> ${parts}.</p>`;
}
