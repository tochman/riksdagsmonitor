import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// Newsroom single door to the Claude API (US-0207, U1 NFR1.1). Kept in one
// constant because ESLint flat config replaces a rule's options when a later
// block names the same rule: every newsroom block that adds its own bans must
// repeat these lists, and sharing them keeps the blocks from drifting apart.
const NEWSROOM_RESTRICTED_IMPORT_PATTERNS = [{
  group: ['@anthropic-ai/*'],
  message: 'Only scripts/newsroom/claude/client.ts may import Anthropic packages; call Claude through callClaude().',
}];

const NEWSROOM_RESTRICTED_SYNTAX = [
  {
    selector: "MemberExpression[object.object.name='process'][object.property.name='env'][property.name='ANTHROPIC_API_KEY']",
    message: 'Only scripts/newsroom/claude/client.ts may read ANTHROPIC_API_KEY.',
  },
  {
    selector: "MemberExpression[object.object.name='process'][object.property.name='env'][property.value='ANTHROPIC_API_KEY']",
    message: 'Only scripts/newsroom/claude/client.ts may read ANTHROPIC_API_KEY.',
  },
  {
    selector: 'ImportExpression[source.value=/^@anthropic-ai\\//]',
    message: 'Only scripts/newsroom/claude/client.ts may import Anthropic packages.',
  },
];

// Collect and the bundle contract (US-0207, U2 NFR2.5, NFR4.6, NFR5.3): no
// Claude client, no Supabase, and none of the MCP client's arbitrary-URL methods.
const COLLECT_RESTRICTED_IMPORT_PATTERNS = [
  {
    group: ['@supabase/*', '**/supabase/**'],
    message: 'Collect and the bundle contract use public data only; Supabase is not allowed here (NFR5.3).',
  },
  {
    group: ['**/newsroom/claude/**'],
    message: 'Collect makes no Claude call; do not import scripts/newsroom/claude/ (NFR2.5).',
  },
  {
    regex: '^\\.\\./claude(/|$)',
    message: 'Collect makes no Claude call; do not import scripts/newsroom/claude/ (NFR2.5).',
  },
];

const COLLECT_RESTRICTED_SYNTAX = [
  {
    selector: "MemberExpression[object.object.name='process'][object.property.name='env'][property.name=/^SUPABASE_/]",
    message: 'Collect and the bundle contract read no Supabase setting (NFR5.3).',
  },
  {
    selector: "MemberExpression[object.object.name='process'][object.property.name='env'][property.value=/^SUPABASE_/]",
    message: 'Collect and the bundle contract read no Supabase setting (NFR5.3).',
  },
  {
    selector: 'CallExpression[callee.property.name=/^(fetchExternalUrlContent|fetchGovernmentDocumentContent)$/]',
    message: 'Collect fetches only allow-listed addresses; arbitrary-URL methods are not allowed (NFR4.6).',
  },
  {
    selector: 'CallExpression[callee.name=/^(fetchExternalUrlContent|fetchGovernmentDocumentContent)$/]',
    message: 'Collect fetches only allow-listed addresses; arbitrary-URL methods are not allowed (NFR4.6).',
  },
];

export default [
  js.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: {
        ...globals.browser,
        ...globals.node,
        ...globals.es2025,
        // Third-party library globals (loaded via script tags)
        Chart: 'readonly',
        d3: 'readonly',
        Papa: 'readonly',
        ChartUtils: 'readonly',
      },
    },
    rules: {
      // Override/add rules here
      'no-unused-vars': ['error', { 
        argsIgnorePattern: '^_',
        varsIgnorePattern: '^_',
        caughtErrorsIgnorePattern: '^_',
      }],
      'no-console': 'off', // Allow console in scripts
      'no-undef': 'error',
      'no-unreachable': 'error',
      'no-constant-condition': ['error', { checkLoops: false }],
    },
  },
  {
    // TypeScript file configuration with type-safety rules
    files: ['**/*.ts'],
    plugins: {
      '@typescript-eslint': tseslint.plugin,
    },
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        ecmaVersion: 'latest',
        sourceType: 'module',
      },
      globals: {
        ...globals.node,
        ...globals.es2025,
      },
    },
    rules: {
      'no-unused-vars': 'off', // TypeScript compiler handles this via noUnusedLocals
      'no-undef': 'off', // TypeScript compiler handles this
      'no-redeclare': 'off', // TypeScript handles this
      'no-console': 'off',
      // Type-safety rules — enforced: zero any types allowed
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  {
    // Newsroom single door to the Claude API (US-0207, U1 NFR1.1): only
    // `scripts/newsroom/claude/client.ts` may import an Anthropic package or
    // read the API key, so every Claude call passes through the budget guard.
    // `tests/newsroom/claude/single-door.test.ts` also scans for raw API hosts,
    // which lint cannot see.
    files: ['scripts/newsroom/**/*.ts'],
    ignores: ['scripts/newsroom/claude/client.ts'],
    rules: {
      'no-restricted-imports': ['error', { patterns: NEWSROOM_RESTRICTED_IMPORT_PATTERNS }],
      'no-restricted-syntax': ['error', ...NEWSROOM_RESTRICTED_SYNTAX],
    },
  },
  {
    // Collect and the bundle contract (US-0207, U2): repeats the single-door
    // lists above and adds the collect bans, because a later block replaces
    // the options of a rule it names (security-design §6).
    files: ['scripts/newsroom/collect/**/*.ts', 'scripts/newsroom/bundle/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [...NEWSROOM_RESTRICTED_IMPORT_PATTERNS, ...COLLECT_RESTRICTED_IMPORT_PATTERNS],
      }],
      'no-restricted-syntax': ['error', ...NEWSROOM_RESTRICTED_SYNTAX, ...COLLECT_RESTRICTED_SYNTAX],
    },
  },
  {
    // Test-specific configuration
    files: ['tests/**/*.test.js', 'tests/**/*.test.ts', '**/*.test.js', '**/*.test.ts'],
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.es2025,
        describe: 'readonly',
        it: 'readonly',
        expect: 'readonly',
        beforeEach: 'readonly',
        afterEach: 'readonly',
        beforeAll: 'readonly',
        afterAll: 'readonly',
        vi: 'readonly',
      },
    },
  },
  {
    // Service Worker — runs in ServiceWorkerGlobalScope, not Window
    files: ['public/sw.js'],
    languageOptions: {
      globals: {
        ...globals.serviceworker,
      },
    },
  },
  {
    // Ignore patterns
    ignores: [
      'node_modules/**',
      '.claude/**', // AI-DLC framework tooling, shipped as-is (not project code)
      '.vitest/**', // Local Vitest UI and coverage output
      'dist/**',
      'coverage/**',
      'cypress/**',
      'builds/**',
      'docs/coverage/**',
      'docs/test-results/**',
      'docs/cypress/**',
      'docs/dependencies/**',
      'docs/api/assets/**', // Ignore generated TypeDoc assets
      '*.min.js',
      'js/lib/**', // Ignore vendored libraries
      'dashboard/lib/**',
      'api/scripts/**', // Ignore generated JSDoc prettify scripts
      'docs/api/scripts/**', // Ignore generated JSDoc prettify scripts
      'api/assets/**', // Ignore TypeDoc generated assets
    ],
  },
];
