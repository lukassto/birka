import js from '@eslint/js';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// Layer rule from AGENTS.md: ui -> react -> core -> nothing of ours. Enforced per folder below.
// Browser-only globals are everything in globals.browser that Node and the language do not have.
const domOnlyGlobals = Object.keys(globals.browser).filter(
  (name) => !(name in globals.node) && !(name in globals.builtin),
);
const restrictedGlobals = domOnlyGlobals.map((name) => ({
  name,
  message: 'src/core must not touch the DOM or browser APIs. Do it in src/react behind an effect.',
}));
const layer = (message, ...groups) => ({
  patterns: groups.map((group) => ({ group, message })),
});
const reactPackages = ['react', 'react/*', 'react-dom', 'react-dom/*'];

export default tseslint.config(
  {
    ignores: [
      'dist',
      'coverage',
      'reports',
      'stryker.config.json',
      '.stryker-tmp',
      'node_modules',
      'demo/dist',
      'demo/.astro',
      'test-results',
      'playwright-report',
      '.github',
    ],
  },
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  reactHooks.configs.flat['recommended-latest'],
  jsxA11y.flatConfigs.strict,
  {
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      'max-lines': ['error', { max: 200, skipBlankLines: true, skipComments: true }],
      'no-restricted-syntax': [
        'error',
        { selector: 'Literal[value=/\\u2014/]', message: 'No em dashes.' },
      ],
    },
  },
  {
    files: ['src/core/**'],
    rules: {
      'no-restricted-globals': ['error', ...restrictedGlobals],
      'no-restricted-imports': [
        'error',
        layer('src/core is the bottom layer: no React and no other birka layer.', [
          ...reactPackages,
          '**/react',
          '**/react/**',
          '**/ui',
          '**/ui/**',
          '**/locales',
          '**/locales/**',
        ]),
      ],
    },
  },
  {
    files: ['src/react/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        layer('src/react may import src/core only, never src/ui or src/locales.', [
          '**/ui',
          '**/ui/**',
          '**/locales',
          '**/locales/**',
        ]),
      ],
    },
  },
  {
    files: ['src/locales/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        layer('src/locales holds plain catalogs: import src/core types only.', [
          ...reactPackages,
          '**/react',
          '**/react/**',
          '**/ui',
          '**/ui/**',
        ]),
      ],
    },
  },
  {
    files: ['tests/**', '*.config.*', 'scripts/**'],
    rules: { 'max-lines': 'off', '@typescript-eslint/no-non-null-assertion': 'off' },
  },
  {
    files: ['**/*.mjs', '*.config.js'],
    ...tseslint.configs.disableTypeChecked,
  },
);
