/**
 * @module tests/supabase/briefings/parse
 * @description The briefing file (unit U7): front matter with `title_en`
 * and `title_sv`, an English and a Swedish body after `<!-- en -->` and
 * `<!-- sv -->`, and the ISO week `YYYY-Www`. A missing title or body is
 * rejected with the field named, so a bad file fails before anything is
 * published.
 */

import { describe, expect, it } from 'vitest';
import { isIsoWeek, parseBriefing } from '../../../supabase/functions/_shared/briefings/parse.js';

const VALID = [
  '---',
  'title_en: Budget week',
  'title_sv: "Budgetveckan: allt om budgeten"',
  '---',
  '',
  '<!-- en -->',
  'The budget passed.',
  '',
  '<!-- sv -->',
  'Budgeten klubbades.',
  '',
].join('\n');

describe('parseBriefing', () => {
  it('reads the titles and both bodies', () => {
    expect(parseBriefing(VALID, '2026-W50')).toEqual({
      ok: true,
      value: {
        week: '2026-W50',
        titleEn: 'Budget week',
        titleSv: 'Budgetveckan: allt om budgeten',
        bodyEn: 'The budget passed.',
        bodySv: 'Budgeten klubbades.',
      },
    });
  });

  it('names a missing title', () => {
    const file = VALID.replace('title_sv: "Budgetveckan: allt om budgeten"\n', '');
    expect(parseBriefing(file, '2026-W50')).toMatchObject({ ok: false, field: 'title_sv' });
  });

  it('names a missing or empty body', () => {
    expect(parseBriefing(VALID.replace('Budgeten klubbades.', ''), '2026-W50')).toMatchObject({ ok: false, field: 'body_sv' });
    expect(parseBriefing(VALID.replace('<!-- en -->', ''), '2026-W50')).toMatchObject({ ok: false, field: 'body_en' });
  });

  it('rejects a file without front matter', () => {
    expect(parseBriefing('Just text', '2026-W50')).toMatchObject({ ok: false, field: 'front_matter' });
  });

  it('checks the ISO week format', () => {
    expect(isIsoWeek('2026-W01')).toBe(true);
    expect(isIsoWeek('2026-W53')).toBe(true);
    expect(isIsoWeek('2026-W54')).toBe(false);
    expect(isIsoWeek('2026-W00')).toBe(false);
    expect(isIsoWeek('2026-50')).toBe(false);
    expect(parseBriefing(VALID, '2026-w50')).toMatchObject({ ok: false, field: 'week' });
  });
});
