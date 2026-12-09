// Dashboard suite environment: its own isolated stack (API :5002, in-memory Mongo :27019, Redis DB 13).
// Never the developer server on :5001 and never the BG-Webapp flows stack on :5101.
export const API_URL = process.env.E2E_API_URL || 'http://127.0.0.1:5002';
// Prefer localhost: on Windows Vite may bind ::1 only, so 127.0.0.1 can fail for the browser.
export const APP_URL = process.env.E2E_APP_URL || 'http://localhost:5174';
export const STACK_DIR = '.e2e-dashboard';

export const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || process.env.SEED_ADMIN_EMAIL || 'admin@builtglory.com';
export const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || process.env.SEED_ADMIN_PASSWORD || 'ChangeMe123!';

export const LIMITED_EMAIL = process.env.E2E_LIMITED_EMAIL || 'e2e-ops@builtglory.test';
export const LIMITED_PASSWORD = process.env.E2E_LIMITED_PASSWORD || 'OpsPass123!';

if (/:5101\b|:5001\b/.test(API_URL)) {
  throw new Error(`[E2E safety] Dashboard e2e must not target ${API_URL}; that is the webapp flows stack or the dev API.`);
}
