import { defineWorkspace } from 'vitest/config'
import { storybookTest } from '@storybook/experimental-addon-test/vitest-plugin'

// specs/web/spec.md — components ship with stories; stories double as tests.
export default defineWorkspace([
  {
    extends: './vitest.config.ts',
    test: {
      name: 'unit',
      environment: 'node',
      include: ['app/**/*.test.ts', 'server/**/*.test.ts'],
    },
  },
  {
    plugins: await storybookTest({ configDir: '.storybook' }),
    // Found late, behind a lazy import; naming it stops a mid-run reload.
    optimizeDeps: { include: ['three/examples/jsm/utils/BufferGeometryUtils.js'] },
    test: {
      name: 'storybook',
      setupFiles: ['.storybook/vitest.setup.ts'],
      browser: {
        enabled: true,
        provider: 'playwright',
        headless: true,
        name: 'chromium',
        // One page at a time: the 3D scenes are drawn in software here, and would
        // starve the menus and focus checks running beside them.
        fileParallelism: false,
      },
    },
  },
])
