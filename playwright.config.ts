import { defineConfig, devices } from '@playwright/test'

// The evaluator starts UI + API itself, so there is deliberately no `webServer` block.
export default defineConfig({
  testDir: './tests',
  workers: 1,
  retries: 0,
  reporter: [['list'], ['json', { outputFile: process.env.PLAYWRIGHT_JSON_OUTPUT_FILE || 'test-results/results.json' }]],
  use: { baseURL: process.env.UI_BASE_URL || process.env.BASE_URL || 'http://127.0.0.1:3000', trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
})
