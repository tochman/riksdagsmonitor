/**
 * @module tests/newsroom/translate/check.test
 * @description The whole check of a Swedish text against its English source
 * (US-0508, U3: BR1.8, BR2.1 to BR2.8, NFR2.1, NFR4.4, NFR8.1, NFR9.1).
 */

import { describe, expect, it } from 'vitest';

import { descriptionWindowForLanguage, titleWindowForLanguage } from '../../../scripts/render-lib/aggregator/seo/serp-budgets.js';
import { checkTranslation } from '../../../scripts/newsroom/translate/check.js';
import { MAX_ENGLISH_CHARS, mismatchLines, type ArticleTexts } from '../../../scripts/newsroom/translate/types.js';
import { ENGLISH, SWEDISH, repeatTo } from './articles.js';

/** The report for the Swedish article with one part of its body changed. */
function linesAfter(from: string, to: string): string[] {
  expect(SWEDISH.body).toContain(from);
  return mismatchLines(checkTranslation(ENGLISH, { ...SWEDISH, body: SWEDISH.body.replace(from, to) }));
}

/** The report for two bodies. */
function linesOf(english: string, swedish: string): string[] {
  return mismatchLines(checkTranslation({ body: english }, { body: swedish }));
}

describe('a good translation', () => {
  it('passes, and passes again', () => {
    const passed = { passed: true, mismatches: [], leftOut: 0 };
    expect(checkTranslation(ENGLISH, SWEDISH)).toEqual(passed);
    expect(checkTranslation(ENGLISH, SWEDISH)).toEqual(passed);
  });

  it('passes without titles and descriptions', () => {
    expect(linesOf(ENGLISH.body, SWEDISH.body)).toEqual([]);
  });
});

describe('headings (BR2.1)', () => {
  it('names the first heading whose level differs', () => {
    expect(linesAfter('### Anslaget', '## Anslaget')).toEqual([
      'headings: different at heading 3: English "### The grant, year by year", Swedish "## Anslaget år för år"',
    ]);
  });

  it('names a missing and an extra heading', () => {
    expect(linesOf('## A\n\n## B', '## A')).toEqual(['headings: missing at heading 2: English "## B", Swedish none', 'length: different 1 words, English 2']);
    expect(linesOf('## A', '## A\n\n# Ö')[0]).toBe('headings: extra at heading 2: English none, Swedish "# Ö"');
  });
});

describe('links (BR2.2, NFR4.4)', () => {
  it('reports a lost and a changed link', () => {
    expect(linesAfter('(#the-grant-year-by-year)', '(#anslaget-ar-for-ar)')).toEqual([
      'links: missing #the-grant-year-by-year',
      'links: extra #anslaget-ar-for-ar',
    ]);
  });

  it('reports an added link, an added image and a repeated one', () => {
    const added = ' [mer](https://evil.example/x) ![bild](spy.png) ![bild](spy.png)';
    expect(linesAfter('under tre år.', `under tre år.${added}`)).toEqual([
      'links: extra https://evil.example/x',
      'links: extra spy.png (2 times)',
    ]);
  });
});

describe('document references (BR2.3)', () => {
  it('reports a changed dok_id and a changed parliamentary number', () => {
    expect(linesOf('Report HD01TU12 and 2025/26:TU12 and 2025/26:139.', 'HD01TU13, 2025/26:TU12 och 2025/26:140.').filter((line) => line.startsWith('doc'))).toEqual([
      'document-references: missing HD01TU12',
      'document-references: missing 2025/26:139',
      'document-references: extra HD01TU13',
      'document-references: extra 2025/26:140',
    ]);
  });

  it('counts the title and description', () => {
    const swedish: ArticleTexts = { ...SWEDISH, description: 'Omröstningen slutade 176 mot 173.' };
    expect(checkTranslation(ENGLISH, swedish).passed).toBe(true);
    const only = checkTranslation({ body: 'A.', title: 'a', description: '2025/26:1' }, { body: 'A.', title: 'a', description: 'x' });
    expect(mismatchLines(only)).toEqual(['document-references: missing 2025/26:1']);
  });
});

describe('figures (BR2.4)', () => {
  it('reports a wrong figure as missing and extra', () => {
    expect(linesAfter('99,5 procent', '95,5 procent')).toEqual(['figures: missing 99.5', 'figures: extra 95,5']);
  });

  it('reports a wrong figure in the title', () => {
    const swedish = { ...SWEDISH, title: SWEDISH.title.replace('1,5 miljarder', '1,5 biljoner') };
    expect(mismatchLines(checkTranslation(ENGLISH, swedish))).toEqual(['figures: missing 1.5 billion', 'figures: extra 1,5 biljoner']);
  });

  it('says when there are too many ambiguous figures', () => {
    const pairs = Array.from({ length: 30 }, (_item, index) => [index + 1, index + 200]);
    const english = pairs.map(([a, b]) => `${a},${b}; ${a}; ${b}`).join('; ');
    const swedish = pairs.map(([a, b]) => `${a} ${b}`).join('; ');
    expect(linesOf(english, swedish)).toContain('figures: different too many ambiguous figures to compare');
  });
});

describe('blocks (BR2.5, NFR4.4)', () => {
  it('passes a translated label, and reports a decimal comma in a diagram', () => {
    expect(linesAfter('"Emot" : 173.0', '"Röstade nej" : 173.0')).toEqual([]);
    expect(linesAfter('"Emot" : 173.0', '"Emot" : 173,0')).toEqual([
      'blocks: missing number 173.0 in fence 1',
      'blocks: extra number 173,0 in fence 1',
    ]);
  });

  it('reports another diagram type, another language and a lost fence', () => {
    expect(linesAfter('pie title', 'mindmap title')).toEqual(['blocks: different first line of fence 1: English "pie", Swedish "mindmap"']);
    expect(linesAfter('```mermaid', '```text')[0]).toBe('blocks: different language of fence 1: English "mermaid", Swedish "text"');
    expect(linesOf('Word\n\n```\nx\n```', 'Ord')).toEqual(['blocks: missing code fences: English 1, Swedish 0']);
  });

  it('reports a lost table row', () => {
    expect(linesAfter('| 2026 | 1 234,5 | -2 % |\n', '')).toContain('blocks: missing table rows: English 4, Swedish 3');
  });

  it('reports an added script tag, and a lost tag', () => {
    expect(linesAfter('under tre år.', 'under tre år. <script>x</script>')).toEqual([
      'blocks: extra HTML tag <script>: English 0, Swedish 1',
      'blocks: extra HTML tag </script>: English 0, Swedish 1',
    ]);
    expect(linesAfter('<b>myndigheten</b>', '<b>myndigheten')).toEqual(['blocks: missing HTML tag </b>: English 1, Swedish 0']);
  });
});

describe('length (BR2.6)', () => {
  const words = (count: number, word: string): string => Array<string>(count).fill(word).join(' ');

  it('passes 24 % more or fewer words, and reports 26 %', () => {
    expect(linesOf(words(100, 'word'), words(124, 'ord'))).toEqual([]);
    expect(linesOf(words(100, 'word'), words(76, 'ord'))).toEqual([]);
    expect(linesOf(words(100, 'word'), words(126, 'ord'))).toEqual(['length: different 126 words, English 100']);
    expect(linesOf(words(100, 'word'), words(74, 'ord'))).toEqual(['length: different 74 words, English 100']);
  });

  it('gives one mismatch and no further checks for a text over 80,000 characters', () => {
    expect(linesOf('## A 5', `## A 6 <b>\n${'x'.repeat(80_000)}`)).toEqual(['length: different Swedish text of 80011 characters, at most 80000 are checked']);
  });
});

describe('title and description (BR2.2, BR2.5, BR2.6)', () => {
  /** The report for the Swedish article with another title or description. */
  const linesWith = (changed: Partial<ArticleTexts>): string[] => mismatchLines(checkTranslation(ENGLISH, { ...SWEDISH, ...changed }));

  it('reports an added link, as an address and as Markdown', () => {
    expect(linesWith({ title: `${SWEDISH.title} https://evil.example/x` })).toEqual(['links: extra https://evil.example/x in the title']);
    expect(linesWith({ description: `${SWEDISH.description} [mer](javascript:alert)` })).toEqual(['links: extra ](javascript:alert) in the description']);
  });

  it('reports added HTML, also in backticks and as a comment', () => {
    expect(linesWith({ title: `${SWEDISH.title} \`<script src=x>\`` })).toEqual(['blocks: extra HTML <script src=x> in the title']);
    expect(linesWith({ description: `${SWEDISH.description} <!-- x -->` })).toEqual(['blocks: extra HTML <!-- x --> in the description']);
  });

  it('checks a Swedish title that has no English one for links and HTML', () => {
    const lines = mismatchLines(checkTranslation({ body: 'Text.' }, { body: 'Text.', title: 'Titel <b> www.evil.example' }));
    expect(lines).toEqual(['links: extra www.evil.example in the title', 'blocks: extra HTML <b> in the title']);
  });

  it('passes links and HTML that the English text has too', () => {
    const extra = ' <b>x</b> https://www.riksdagen.se/sv/';
    expect(checkTranslation(
      { ...ENGLISH, description: ENGLISH.description + extra },
      { ...SWEDISH, description: SWEDISH.description + extra },
    ).passed).toBe(true);
  });

  it('reports a title or description that the page would cut off', () => {
    const check = (field: 'title' | 'description', length: number): string[] => (
      mismatchLines(checkTranslation({ body: 'Text.', [field]: 'x'.repeat(60) }, { body: 'Text.', [field]: 'y'.repeat(length) }))
    );
    expect(check('title', 70)).toEqual([]);
    expect(check('title', 71)).toEqual(['length: different title of 71 characters, at most 70']);
    expect(check('description', 200)).toEqual([]);
    expect(check('description', 201)).toEqual(['length: different description of 201 characters, at most 200']);
    expect([titleWindowForLanguage('sv').hardMax, descriptionWindowForLanguage('sv').hardMax]).toEqual([70, 200]);
  });

  it('ends within 5 seconds on a hostile title', () => {
    for (const piece of ['](', '<a', 'www.']) linesWith({ title: piece.repeat(15_000) });
  }, 5_000);
});

describe('quotations', () => {
  const ORIGINALS = ['HE1054: Från och med 2026 står Sverige utan en samlad strategi för ANDTS-arbetet.', 'HE1056: Detta kommer enligt många bedömare att leda till högre priser.'];
  const english = 'She writes: "Since 2026 Sweden has no joint strategy for the work" (translated).';
  const check = (swedish: string, originals: readonly string[] | undefined = ORIGINALS): string[] => (
    mismatchLines(checkTranslation({ body: english }, { body: swedish }, originals))
  );

  it('accepts the words of the original, whole or in part, with other marks and spaces', () => {
    expect(check('Hon skriver: ”Från och med 2026 står Sverige utan en samlad strategi för ANDTS-arbetet.”')).toEqual([]);
    expect(check('Från och med 2026 står Sverige ”utan en *samlad*\nstrategi för ANDTS-arbetet”, skriver hon.')).toEqual([]);
    expect(check('Hon skriver: "Från och med 2026 … utan en samlad strategi för ANDTS‑arbetet".')).toEqual([]);
  });

  it('reports a quotation that was translated back', () => {
    expect(check('Hon skriver: ”Sedan 2026 saknar Sverige en gemensam strategi för arbetet”.')).toEqual([
      'quotations: different not the original words: "Sedan 2026 saknar Sverige en gemensam strategi för arbetet"',
    ]);
    expect(check('Hon skriver: ”Sedan 2026 saknar Sverige en gemensam strategi för arbetet”.', [])).toHaveLength(1);
  });

  it('reports a Swedish quotation that is called translated', () => {
    expect(check('Hon skriver: ”Från och med 2026 står Sverige utan en samlad strategi” (översatt).')).toEqual(['quotations: extra (översatt)']);
  });

  it('lets single words and short names stand in quotation marks', () => {
    expect(check('Strategin kallas ”ANDTS”, och sedan 2026 finns ”ingen ny plan” för det arbetet i landet.')).toEqual([]);
  });

  it('is left out when the originals are not known', () => {
    const body = 'Hon skriver: ”Sedan 2026 saknar Sverige en gemensam strategi för arbetet” (översatt).';
    expect(checkTranslation({ body: english }, { body }).passed).toBe(true);
  });

  it('ends within 5 seconds on a hostile text', () => {
    check('”a b c d e'.repeat(8_000));
    check('”'.repeat(79_000));
  }, 5_000);
});

describe('leftover English (BR2.7, NFR9.1)', () => {
  const paragraph = 'The committee wants the Government to report on the state of rail before the summer.';

  it('reports a banned phrase in the text, the title and a diagram label', () => {
    expect(linesAfter('## Nyckelfynd', '## Key Takeaways')).toEqual(['english-left: extra phrase "Key Takeaways"']);
    expect(mismatchLines(checkTranslation(ENGLISH, { ...SWEDISH, title: `${SWEDISH.title} Executive Brief` }))).toEqual([
      'english-left: extra phrase "Executive Brief"',
    ]);
    expect(linesAfter('"Emot"', '"Confidence"')).toEqual(['english-left: extra phrase "Confidence"']);
  });

  it('does not report a banned word inside a link target', () => {
    expect(linesOf('[a](x/confidence.md)', '[a](x/confidence.md)')).toEqual([]);
  });

  it('reports an untranslated paragraph or list item of 12 words or more', () => {
    expect(linesOf(paragraph, paragraph)).toEqual([`english-left: extra untranslated text "${paragraph.slice(0, 80)}"`]);
    expect(linesOf(`- ${paragraph}`, `- ${paragraph}`)).toHaveLength(1);
  });

  it('does not report a short line or a Swedish quotation that is the same in both', () => {
    expect(linesOf('The vote of the day was it.', 'The vote of the day was it.')).toEqual([]);
    const quotation = 'Vi vill att regeringen ska ta fram en plan för hela landet och för alla som bor där.';
    expect(linesOf(quotation, quotation)).toEqual([]);
  });

  it('checks a Swedish title that has no English one to compare with', () => {
    const result = checkTranslation({ body: 'A.' }, { body: 'A.', title: 'BLUF 5', description: 'x' });
    expect(mismatchLines(result)).toEqual(['english-left: extra phrase "BLUF"']);
  });
});

describe('the report (BR1.8, BR2.8, NFR8.1)', () => {
  it('runs every check and reports in a fixed order', () => {
    const english = '## A\n\n[a](x.md) HD01TU12 was 5\n\n| a |\n\nThe end of the story is that the vote was the last of the day.';
    const swedish = '# A\n\n[a](y.md) HD01TU13 var 6\n\nThe end of the story is that the vote was the last of the day.\n\nOch så vidare och så vidare och så vidare.';
    const checks = checkTranslation({ body: english }, { body: swedish }).mismatches.map((item) => item.check);
    expect([...new Set(checks)]).toEqual(['headings', 'links', 'document-references', 'figures', 'blocks', 'length', 'english-left']);
  });

  it('keeps 50 of 200 mismatches and counts the rest', () => {
    const list = (prefix: string): string => Array.from({ length: 100 }, (_item, index) => `[a](${prefix}${index})`).join(' ');
    const result = checkTranslation({ body: list('en-') }, { body: list('sv-') });
    expect(result.mismatches).toHaveLength(50);
    expect(result.leftOut).toBe(150);
    expect(mismatchLines(result)).toHaveLength(51);
    expect(mismatchLines(result).at(-1)).toBe('and 150 more differences');
  });

  it('keeps every detail to one line of at most 200 characters', () => {
    const { mismatches } = checkTranslation({ body: `## ${'a'.repeat(900)}\n\n[a](<${'b\t'.repeat(400)}>)` }, { body: 'A.' });
    expect(mismatches.length).toBeGreaterThan(1);
    for (const line of [...mismatches.map((item) => item.detail), ...mismatchLines({ mismatches, leftOut: 0 })]) {
      expect(line.length).toBeLessThanOrEqual(200);
      expect(line).not.toMatch(/\p{Cc}/u);
    }
  });
});

describe('bounded work (NFR2.1)', () => {
  it('passes a correct translation of an article at the length limit within 5 seconds', () => {
    const copies = Math.floor(MAX_ENGLISH_CHARS / ENGLISH.body.length);
    const started = performance.now();
    const result = checkTranslation(
      { ...ENGLISH, body: ENGLISH.body.repeat(copies) },
      { ...SWEDISH, body: SWEDISH.body.repeat(copies) },
    );
    expect(performance.now() - started).toBeLessThan(5_000);
    expect(result.passed).toBe(true);
  });

  it('ends within 5 seconds on 80,000 characters with a long run of ambiguous figures', () => {
    const run = Array.from({ length: 4_000 }, (_item, index) => `${(index % 900) + 1} ${(index % 700) + 200}`).join('; ');
    const swedish = run + repeatTo(' 14.30 och så', 80_000 - run.length);
    const english = run.replace(/(\d+) (\d+)/g, '$1,$2; $1; $2').slice(0, 80_000);
    const started = performance.now();
    expect(checkTranslation({ body: english }, { body: swedish }).passed).toBe(false);
    expect(performance.now() - started).toBeLessThan(5_000);
  });

  it.each([
    ['comment marks', '<!--'],
    ['nested comment marks', '<!<!---->--'],
    ['link marks', ']('],
    ['tags', '<a '],
    ['tags with open quotes', '<a href="'],
    ['backticks', '` `` '],
    ['quote marks', '>'],
    ['spaces', ' '],
    ['digits', '1'],
    ['zeros', '0'],
    ['digit groups', '100 '],
    ['brackets', '['],
    ['fences', '```\n'],
  ])('ends within 5 seconds on 80,000 characters of %s', (_name, unit) => {
    const body = `${repeatTo(unit, 79_990)}x`;
    const started = performance.now();
    checkTranslation({ body }, { body });
    expect(performance.now() - started).toBeLessThan(5_000);
  });
});
