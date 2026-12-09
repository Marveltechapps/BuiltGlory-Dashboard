import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';
import { ADMIN_EMAIL, ADMIN_PASSWORD, API_URL as API, APP_URL as APP, STACK_DIR } from './e2e/helpers/env';

const root = path.dirname(fileURLToPath(import.meta.url));
const serviceRoot = path.resolve(root, '..', 'BG-Service');
const startServers = process.env.E2E_START_SERVERS !== '0';
// Default: an isolated in-memory MongoDB stack. Set E2E_MONGODB_URI only to point the API at another local test DB.
const externalMongo = process.env.E2E_MONGODB_URI;

/** QA-BUG-010: refuse to start the API against a shared/production MongoDB. */
const assertSafeMongoUri = (uri: string | undefined, label: string) => {
  const value = String(uri || '').trim();
  if (!value) {
    throw new Error(
      `[E2E safety] ${label} is missing. Set a local/test MongoDB URI (e.g. mongodb://127.0.0.1:27017/bg-e2e) before starting servers.`
    );
  }
  const lower = value.toLowerCase();
  const isLocal =
    lower.includes('127.0.0.1') ||
    lower.includes('localhost') ||
    lower.includes('mongodb-memory') ||
    /\/bg[-_]?(e2e|test|qa)\b/i.test(value);
  const looksShared =
    lower.includes('mongodb+srv://') ||
    lower.includes('amazonaws.com') ||
    lower.includes('mongo.cosmos') ||
    lower.includes('atlas');
  if (!isLocal || looksShared) {
    throw new Error(
      `[E2E safety] ${label} does not look like an isolated local/test database. ` +
        `Refusing to start. Unset E2E_MONGODB_URI to use the in-memory stack, or use E2E_START_SERVERS=0 with an already-isolated API.`
    );
  }
};

if (startServers && externalMongo !== undefined) assertSafeMongoUri(externalMongo, 'E2E_MONGODB_URI');

const reuseExistingServer = process.env.E2E_REUSE_SERVER === '1';
const apiPort = new URL(API).port || '5002';
const appPort = new URL(APP).port || '5174';

const apiServer = externalMongo
  ? {
      command: 'node src/server.js',
      cwd: serviceRoot,
      url: `${API}/health`,
      // Default false so a developer Atlas server on :5002 is never reused silently (QA-BUG-010).
      reuseExistingServer,
      timeout: 180_000,
      env: {
        ...process.env,
        PORT: apiPort,
        NODE_ENV: 'test',
        MONGODB_URI: externalMongo,
        REDIS_URL: process.env.E2E_REDIS_URL || 'redis://127.0.0.1:6379/13',
        SMS_DELIVERY_MODE: 'log',
        AWS_S3_BUCKET: '',
        AWS_ACCESS_KEY_ID: '',
        AWS_SECRET_ACCESS_KEY: '',
      },
    }
  : {
      // In-memory replica set + Redis DB 13 + seeded admin; never loads BG-Service/.env.
      command: 'node scripts/e2e-stack.mjs',
      cwd: serviceRoot,
      wait: { stdout: /\[e2e-stack\] ready/ },
      timeout: 240_000,
      env: {
        ...process.env,
        E2E_STACK_DIR: STACK_DIR,
        E2E_API_PORT: apiPort,
        E2E_MONGO_PORT: process.env.E2E_MONGO_PORT || '27019',
        E2E_REDIS_DB: process.env.E2E_REDIS_DB || '13',
        E2E_ADMIN_EMAIL: ADMIN_EMAIL,
        E2E_ADMIN_PASSWORD: ADMIN_PASSWORD,
        E2E_WEB_URL: APP,
        E2E_DASHBOARD_URL: APP,
        E2E_REUSE: reuseExistingServer ? '1' : '0',
      },
    };

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 20_000 },
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: {
    ...devices['Desktop Chrome'],
    // Prefer installed Google Chrome (matches BG-Webapp e2e) so sandbox chromium download is not required.
    channel: 'chrome',
    baseURL: APP,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    // Video needs Playwright ffmpeg; keep off so UI e2e can run without an extra binary install.
    video: 'off',
  },
  projects: [
    { name: 'chromium', testIgnore: /responsive\.spec\.ts$/ },
    { name: 'tablet', testMatch: /responsive\.spec\.ts$/, use: { viewport: { width: 820, height: 1180 } } },
    { name: 'mobile', testMatch: /responsive\.spec\.ts$/, use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  webServer: startServers
    ? [
        apiServer,
        {
          command: `npx vite --host 127.0.0.1 --port ${appPort} --strictPort`,
          cwd: root,
          url: APP,
          reuseExistingServer,
          timeout: 180_000,
          env: {
            ...process.env,
            VITE_API_URL: API,
            VITE_SOCKET_URL: API,
          },
        },
      ]
    : undefined,
});
