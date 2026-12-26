/**
 * Standard Playwright Test configuration (for running locally with @playwright/test).
 * In headless AI Studio containers without @playwright/test installed, run:
 *   npm run test:e2e:smoke   (uses global playwright-cli via tests/e2e/runner.mjs)
 *   npm run test:e2e
 */
const config = {
  testDir: './tests/e2e',
  testMatch: /.*\.spec\.ts/,
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  expect: {
    timeout: 15_000,
  },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://127.0.0.1:3000',
    viewport: { width: 1280, height: 720 },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    launchOptions: {
      args: [
        '--use-angle=swiftshader',
        '--use-gl=angle',
        '--enable-unsafe-swiftshader',
        '--ignore-gpu-blocklist',
      ],
    },
  },
  webServer: {
    command: 'npm run build:e2e && npx vite preview --outDir dist-e2e --port 3000 --strictPort',
    url: 'http://127.0.0.1:3000',
    reuseExistingServer: true,
    timeout: 90_000,
  },
};

export default config;
