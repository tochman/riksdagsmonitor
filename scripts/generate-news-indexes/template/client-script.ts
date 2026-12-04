/**
 * @module generate-news-indexes/template/client-script
 * @description Inline `<script>` for the news list: prelude constants plus
 * the shared runtime (rendering, filtering, sorting, search).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { ArticleDisplayData } from '../types.js';
import { buildPrelude } from './client-script-prelude.js';
import { CLIENT_RUNTIME_BODY } from './client-script-runtime.js';

export interface ClientScriptInput {
  readonly displayData: readonly ArticleDisplayData[];
}

export function renderClientScript(input: ClientScriptInput): string {
  return `  <script>
${buildPrelude({ displayData: input.displayData })}
${CLIENT_RUNTIME_BODY}  </script>`;
}
