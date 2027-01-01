import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/browser',
  fullyParallel: true,
  reporter: 'line',
  use: {
    baseURL: 'http://127.0.0.1:3223',
    reducedMotion: 'reduce',
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--enable-unsafe-swiftshader'] },
  } as never,
  // The built site, as it is published. Build it first.
  webServer: { command: 'python3 -m http.server 3223 --bind 127.0.0.1 -d out', url: 'http://127.0.0.1:3223', reuseExistingServer: false, stderr: 'ignore' },
});
