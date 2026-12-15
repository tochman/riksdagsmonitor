/**
 * @module Infrastructure/RenderLib/Markdown/RehypeHeadingIds
 * @description Gives the n-th heading the n-th id of a list. A translated
 * article so gets the anchors of its original, and links to them keep
 * working. It runs before {@link rehypeSlugWithPrefix}, which leaves a
 * heading with an id alone, so the link on each heading points there too.
 */

import type { Element, Root } from 'hast';
import { visit } from 'unist-util-visit';

/** A list that does not fit the text is the caller's to find, by comparing the result. */
export function rehypeHeadingIds({ ids }: { ids: readonly string[] }) {
  return (tree: Root): void => {
    let next = 0;
    visit(tree, 'element', (node: Element) => {
      if (!/^h[1-6]$/.test(node.tagName)) return;
      if (next < ids.length) node.properties = { ...node.properties, id: ids[next] };
      next += 1;
    });
  };
}
