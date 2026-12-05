/**
 * @module copy-vendor-fonts
 * @description Copies the two Direction A typefaces from their pinned
 *              Fontsource packages into `public/fonts/`, so the site serves
 *              its fonts from its own origin and never from a font CDN
 *              (`tests/no-external-cdn.test.ts`, SECURITY_ARCHITECTURE.md).
 *
 *              - `@fontsource-variable/source-serif-4` (headings)
 *              - `@fontsource-variable/public-sans` (text)
 *
 *              Both are under the SIL Open Font License 1.1. Only the
 *              upright variable-weight files for the latin and latin-ext
 *              subsets are copied; `styles/foundation/tokens.css` declares
 *              them with `unicode-range`, so a page only downloads latin-ext
 *              when it needs it. Vite copies `public/` into `dist/` verbatim,
 *              so the `/fonts/…` URLs (and the head preloads) stay stable.
 *
 *              The copies are gitignored: they are reproducible from the
 *              pinned devDependencies (Open_Source_Policy.md, vendored copies
 *              trace back to an SBOM entry). Run as part of `prebuild` and
 *              `predev`.
 *
 * @example
 *   npx tsx scripts/copy-vendor-fonts.ts
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TARGET = resolve(REPO_ROOT, 'public', 'fonts');

/** One font file to copy: the package and the file name inside its `files/`. */
interface FontFile {
  readonly pkg: string;
  readonly file: string;
}

/** The files `styles/foundation/tokens.css` declares. */
export const VENDOR_FONT_FILES: readonly FontFile[] = [
  { pkg: '@fontsource-variable/source-serif-4', file: 'source-serif-4-latin-wght-normal.woff2' },
  { pkg: '@fontsource-variable/source-serif-4', file: 'source-serif-4-latin-ext-wght-normal.woff2' },
  { pkg: '@fontsource-variable/public-sans', file: 'public-sans-latin-wght-normal.woff2' },
  { pkg: '@fontsource-variable/public-sans', file: 'public-sans-latin-ext-wght-normal.woff2' },
];

/** Copy every font file into `targetDir`. Throws, naming the file, when one is missing. */
export function copyVendorFonts(nodeModules: string, targetDir: string): number {
  if (!existsSync(targetDir)) mkdirSync(targetDir, { recursive: true });
  for (const { pkg, file } of VENDOR_FONT_FILES) {
    const source = join(nodeModules, pkg, 'files', file);
    if (!existsSync(source)) {
      throw new Error(`copy-vendor-fonts: ${source} not found. Run \`npm ci\` to install ${pkg}.`);
    }
    copyFileSync(source, join(targetDir, file));
  }
  return VENDOR_FONT_FILES.length;
}

const isEntryPoint = process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntryPoint) {
  try {
    const count = copyVendorFonts(join(REPO_ROOT, 'node_modules'), TARGET);
    if (!process.argv.includes('--quiet')) console.log(`Copied ${count} font files to public/fonts/`);
  } catch (error: unknown) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
