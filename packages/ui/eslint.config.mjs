import { baseConfig } from '@nulogic/config/eslint/base';
export default baseConfig({
  layer: 'ui',
  tsconfigRootDir: import.meta.dirname,
  extraIgnores: ['scripts/**'],
});
