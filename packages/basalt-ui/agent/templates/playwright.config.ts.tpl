import { defineConfig, devices } from '@playwright/test'

// The pages lane: the specs run against the built app, so the server builds before it serves.
const PORT = 4173

export default defineConfig({
  testDir: 'e2e',
  use: { baseURL: `http://127.0.0.1:${PORT}` },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `{{RUN}} build && {{EXEC}} vite preview --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `http://127.0.0.1:${PORT}`,
    timeout: 180_000,
    reuseExistingServer: false,
  },
})
