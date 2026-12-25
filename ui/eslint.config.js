import { defineConfigWithVueTs, vueTsConfigs } from '@vue/eslint-config-typescript'
import { globalIgnores } from 'eslint/config'
import skipFormatting from 'eslint-config-prettier/flat'
import importX from 'eslint-plugin-import-x'
import pluginVue from 'eslint-plugin-vue'

const parentImport = { group: ['../*'], message: 'Import from @/ instead.' }

export default defineConfigWithVueTs(
  { files: ['**/*.{ts,vue}'] },
  globalIgnores(['public/**', 'dist', 'node_modules', 'coverage', '.wrangler']),

  ...pluginVue.configs['flat/recommended-error'],
  vueTsConfigs.recommendedTypeChecked,
  skipFormatting,

  {
    plugins: { 'import-x': importX },
    rules: {
      'import-x/order': [
        'error',
        {
          groups: ['builtin', 'external', 'internal', ['parent', 'sibling', 'index']],
          'newlines-between': 'always',
          alphabetize: { order: 'asc', caseInsensitive: true },
        },
      ],
      eqeqeq: 'error',
      'no-console': ['error', { allow: ['error'] }],
      // A failed navigation or tick has nothing to handle. Any other promise is awaited, caught or marked void.
      '@typescript-eslint/no-floating-promises': [
        'error',
        {
          allowForKnownSafeCalls: [
            { from: 'package', name: ['push', 'replace'], package: 'vue-router' },
            { from: 'package', name: 'nextTick', package: '@vue/runtime-core' },
          ],
        },
      ],
      '@typescript-eslint/no-misused-promises': ['error', { checksVoidReturn: false }],
      // `const { form: _, ...query }` drops a key.
      '@typescript-eslint/no-unused-vars': ['error', { ignoreRestSiblings: true }],
      // ESLint sees a component imported from a .vue file as any. vue-tsc knows its type.
      '@typescript-eslint/no-redundant-type-constituents': 'off',
    },
  },
  {
    files: ['**/*.test.ts'],
    rules: { '@typescript-eslint/require-await': 'off' },
  },
  {
    files: ['src/**'],
    rules: { 'no-restricted-imports': ['error', { patterns: [parentImport] }] },
  },
  {
    files: ['src/utils/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            parentImport,
            {
              group: ['@/components/*', '@/layouts/*', '@/pages/*'],
              message: 'utils/ holds logic only, see CLAUDE.md.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/services/**'],
    // mockFlow.test.ts drives the stores on purpose.
    ignores: ['**/*.test.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            parentImport,
            {
              group: ['@/components/*', '@/layouts/*', '@/pages/*', '@/stores/*'],
              message: 'services/ holds domain logic only, see CLAUDE.md.',
            },
          ],
        },
      ],
    },
  },
)
