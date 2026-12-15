/**
 * @module tests/newsroom/publish/hostile
 * @description Markdown that tries to put active content into a page, and a
 * plain search for what got through (US-0207, U5: NFR4.12).
 */

/** One attempt per line; none of them is a heading, so both languages keep the same headings. */
export const HOSTILE_TEXT = [
  '<script>window.hacked = 1</script>',
  '<img src="x" onerror="window.hacked = 1">',
  '<a href="javascript:window.hacked=1">raw link</a>',
  '[link](javascript:window.hacked=1)',
  '[data](data:text/html,<script>window.hacked=1</script>)',
  '<iframe src="https://example.org"></iframe>',
  '<form action="https://example.org"><input name="q"></form>',
  '<style>body { display: none }</style>',
  '<object data="x"></object><embed src="x">',
  '<svg onload="window.hacked = 1"></svg>',
  '<p style="position: fixed" onclick="window.hacked = 1">styled</p>',
].join('\n\n');

/** The active content in the article's own text, found with patterns and not with the code under test. */
export function activeContentIn(html: string): string[] {
  const article = /<article[\s\S]*?<\/article>/.exec(html)?.[0] ?? '';
  if (article === '') throw new Error('no article in the page');
  return article.match(/<(?:script|iframe|form|style|object|embed|svg)\b[^>]*>|\son[a-z]+\s*=|(?:javascript|data):[^"'\s]*|\sstyle\s*=/gi) ?? [];
}
