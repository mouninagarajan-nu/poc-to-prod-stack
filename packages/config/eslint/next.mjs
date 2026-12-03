// ESLint for the Next.js app: Next's rules (incl. a11y + Core Web Vitals) + our shared rules.
import nextVitals from 'eslint-config-next/core-web-vitals';
import { defineConfig } from 'eslint/config';
import { baseConfig } from './base.mjs';

/** @param {{ tsconfigRootDir: string }} opts */
export function nextConfig({ tsconfigRootDir }) {
  return defineConfig([
    ...nextVitals,
    ...baseConfig({
      layer: 'web',
      tsconfigRootDir,
      extraIgnores: ['playwright-report/**', 'test-results/**'],
    }),
    {
      files: ['**/*.tsx'],
      rules: {
        // Stricter accessibility than Next's defaults
        'jsx-a11y/click-events-have-key-events': 'error',
        'jsx-a11y/no-static-element-interactions': 'error',
        'jsx-a11y/label-has-associated-control': 'error',
        'jsx-a11y/no-autofocus': 'error',
        '@next/next/no-img-element': 'error',
      },
    },
    {
      // Only the composition root may wire adapters.
      files: ['src/server/container.ts', 'src/server/db.ts'],
      rules: { 'no-restricted-imports': 'off' },
    },
    {
      files: ['**/*.{js,mjs,cjs}'],
      rules: { 'import/no-anonymous-default-export': 'off' },
    },
  ]);
}
