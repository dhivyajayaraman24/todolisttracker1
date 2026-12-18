import { defineConfig, devices } from '@playwright/test';

const previewPort = 5173;
const staticPort = 4173;

export default defineConfig({
  testDir: './tests',
  workers: 1,
  fullyParallel: false,
  retries: 0,
  use: {
    baseURL: `http://127.0.0.1:${previewPort}`,
    headless: true,
    trace: 'on',
    screenshot: 'on',
    video: 'on',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      command: 'test -d node_modules || npm install --no-audit --no-fund; npm run dev -- --port 5173',
      cwd: '../frontend',
      url: `http://127.0.0.1:${previewPort}/`,
      reuseExistingServer: false,
      timeout: 180000,
    },
    {
      command: 'test -d node_modules || npm install --no-audit --no-fund; npm run build; node ../e2e/support/static-server.mjs --port 4173 --root dist --base /todo-list-tracker/',
      cwd: '../frontend',
      url: `http://127.0.0.1:${staticPort}/todo-list-tracker/`,
      reuseExistingServer: false,
      timeout: 180000,
    },
  ],
});
