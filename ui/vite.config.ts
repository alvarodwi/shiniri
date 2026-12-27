import path from 'path'

import UnoCSS from '@unocss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

import packageJson from './package.json' with { type: 'json' }

export default defineConfig(({ command, mode }) => {
  // Mock mode is dev-server only; a build with its placeholder IDs would be a broken app.
  if (command === 'build' && mode === 'mock')
    throw new Error('Mock mode is dev only: use bun run dev:mock.')
  return {
    plugins: [vue(), UnoCSS()],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, './src'),
      },
    },
    // GLOSSARY.md sits at the repo root and feeds the Stats tooltips.
    server: {
      fs: { allow: ['..'] },
      proxy: { '/api': `http://localhost:${process.env.WORKER_PORT ?? 8788}` },
    },
    define: {
      __APP_VERSION__: JSON.stringify(packageJson.version),
      // bun run dev:mock only. A literal false in every build, so mock code is dropped from the bundle.
      __MOCK__: JSON.stringify(command === 'serve' && mode === 'mock'),
    },
    test: {
      environment: 'happy-dom',
      // tests must not depend on .env.local
      env: { VITE_JOURNAL_SHEET_ID: 'test-journal', VITE_GACHA_SHEET_ID: 'test-gacha' },
      coverage: {
        // Vitest's V8 provider does not work on Bun.
        provider: 'istanbul',
        include: ['src/**/*.{ts,vue}'],
        // Tests and their helpers. main.ts only starts the app. Sonar excludes the same files.
        exclude: [
          '**/*.test.ts',
          'src/testing/**',
          '**/*.fixture.ts',
          '**/testTables.ts',
          '**/overcoreTestData.ts',
          'src/main.ts',
        ],
        reporter: ['text-summary', 'lcovonly'],
      },
    },
  }
})
