import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/browser',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: { baseURL: 'http://localhost:5174', browserName: 'chromium', trace: 'off', screenshot: 'off' },
  webServer: {
    command: 'npm run dev -- --port 5174',
    url: 'http://localhost:5174',
    reuseExistingServer: false,
    env: {
      VITE_COGNITO_AUTHORITY: 'https://issuer.example.test/pool',
      VITE_COGNITO_DOMAIN: 'https://auth.example.test',
      VITE_COGNITO_CLIENT_ID: 'test-public-client',
      VITE_API_BASE_URL: 'https://api.example.test',
      VITE_API_SCOPE: 'message-api/read',
    },
  },
});
