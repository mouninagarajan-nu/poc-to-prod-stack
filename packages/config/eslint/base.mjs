// Shared ESLint rules for every package. Each package picks its architecture `layer`,
// which decides what it may import (the hexagonal dependency rule, enforced).
import tseslint from 'typescript-eslint';
import globals from 'globals';
import { defineConfig, globalIgnores } from 'eslint/config';

const FRAMEWORKS = ['next', 'next/*', 'react', 'react-dom', 'react/*'];
const DB = ['drizzle-orm', 'drizzle-orm/*', 'pg', '@electric-sql/*'];
const ADAPTERS = ['@nulogic/db-postgres', '@nulogic/db-postgres/*', '@nulogic/mocks', '@nulogic/mocks/*'];
const VENDORS = ['@vercel/*', 'better-auth', 'better-auth/*'];

/** What each layer may NOT import. */
const LAYER_FORBIDDEN = {
  contracts: {
    patterns: [
      ...FRAMEWORKS,
      ...DB,
      ...ADAPTERS,
      ...VENDORS,
      '@nulogic/core',
      '@nulogic/core/*',
      '@nulogic/ui',
    ],
    why: 'contracts are pure shared types + schemas',
  },
  core: {
    patterns: [...FRAMEWORKS, ...DB, ...ADAPTERS, ...VENDORS, '@nulogic/ui'],
    why: 'core (business logic) must not depend on frameworks, databases or vendors; use a port',
  },
  adapter: {
    patterns: [...FRAMEWORKS, '@nulogic/ui'],
    why: 'adapters implement ports; they never touch UI frameworks',
  },
  ui: {
    patterns: [...DB, ...ADAPTERS, '@nulogic/core', '@nulogic/core/*'],
    why: 'UI components are presentational; data comes from pages',
  },
  web: {
    patterns: [...DB, ...ADAPTERS],
    why: 'the web app talks to use cases via src/server/container.ts only',
  },
};

const ROLE_CHECK = {
  selector: 'BinaryExpression[operator=/^[!=]==$/]:has(MemberExpression[property.name=/^roles?$/])',
  message: 'Check permissions (actor.can("order:cancel:own")), never role names.',
};
const IMPURE_IN_CORE = [
  {
    selector: "NewExpression[callee.name='Date'][arguments.length=0]",
    message: 'Use the Clock port (testable time).',
  },
  {
    selector: "CallExpression[callee.object.name='Date'][callee.property.name='now']",
    message: 'Use the Clock port (testable time).',
  },
  {
    selector: "CallExpression[callee.object.name='Math'][callee.property.name='random']",
    message: 'Use the IdGenerator port or pass randomness in.',
  },
  { selector: "CallExpression[callee.property.name='randomUUID']", message: 'Use the IdGenerator port.' },
];

/**
 * @param {{ layer: keyof typeof LAYER_FORBIDDEN, tsconfigRootDir: string, extraIgnores?: string[] }} opts
 */
export function baseConfig({ layer, tsconfigRootDir, extraIgnores = [] }) {
  const forbidden = LAYER_FORBIDDEN[layer];
  return defineConfig([
    globalIgnores([
      '**/dist/**',
      '**/.next/**',
      '**/coverage/**',
      '**/migrations/**',
      '**/next-env.d.ts',
      ...extraIgnores,
    ]),
    {
      files: ['**/*.{ts,tsx,mts}'],
      extends: [tseslint.configs.recommendedTypeChecked],
      languageOptions: {
        parserOptions: { projectService: true, tsconfigRootDir },
        globals: { ...globals.node },
      },
      rules: {
        'max-lines': ['error', { max: 300, skipBlankLines: true, skipComments: true }],
        'max-lines-per-function': ['error', { max: 150, skipBlankLines: true, skipComments: true }],
        'no-console': 'error',
        'no-await-in-loop': 'error',
        '@typescript-eslint/no-explicit-any': 'error',
        '@typescript-eslint/consistent-type-imports': 'error',
        '@typescript-eslint/no-floating-promises': 'error',
        '@typescript-eslint/no-misused-promises': ['error', { checksVoidReturn: { attributes: false } }],
        '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
        'no-restricted-imports': [
          'error',
          { patterns: [{ group: forbidden.patterns, message: `Layer "${layer}": ${forbidden.why}.` }] },
        ],
        'no-restricted-syntax': ['error', ROLE_CHECK, ...(layer === 'core' ? IMPURE_IN_CORE : [])],
      },
    },
    {
      files: ['**/*.test.{ts,tsx}', '**/test/**', '**/e2e/**'],
      rules: {
        'max-lines-per-function': 'off',
        'no-restricted-syntax': ['error', ROLE_CHECK],
        '@typescript-eslint/no-non-null-assertion': 'off',
        '@typescript-eslint/unbound-method': 'off',
        '@typescript-eslint/require-await': 'off', // fakes implement async ports synchronously
      },
    },
    {
      files: ['**/*.{js,mjs,cjs}'],
      extends: [tseslint.configs.disableTypeChecked],
      languageOptions: { globals: { ...globals.node } },
    },
  ]);
}
