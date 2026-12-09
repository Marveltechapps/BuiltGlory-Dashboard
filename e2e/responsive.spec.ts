/**
 * Runs under the `tablet` (820×1180) and `mobile` (390×844, touch) projects only. Records are seeded through the same
 * public/admin HTTP endpoints the apps use; the pipeline actions themselves are covered by the sell/buy UI suites.
 */
import { expect, test, type Page } from '@playwright/test';
import { ensureE2EAdmins } from './helpers/api';
import { listedProperty, newCustomer, ok, submitBuyEnquiry, submitSellRequest } from './helpers/customer';
import { loginViaUi } from './helpers/ui';

let acqId = '';
let dealId = '';

async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, 'page should not scroll horizontally').toBeLessThanOrEqual(1);
}

test.beforeAll(async () => {
  const adminToken = (await ensureE2EAdmins()).accessToken;
  const customer = await newCustomer('E2E Responsive Customer');
  const sell = await submitSellRequest(customer, `E2E Responsive Villa ${Date.now()}`);
  const acquisition = await ok<any>(`/admin/sell-requests/${sell._id || sell.id}/create-acquisition`, { method: 'POST', token: adminToken, body: '{}' });
  acqId = String(acquisition._id || acquisition.id);
  const propertyId = await listedProperty(adminToken, `E2E Responsive Listing ${Date.now()}`);
  const enquiry = await submitBuyEnquiry(customer, propertyId);
  const deal = await ok<any>(`/admin/buy-enquiries/${enquiry._id || enquiry.id}/convert-to-deal`, { method: 'POST', token: adminToken, body: '{}' });
  dealId = String(deal._id || deal.id);
});

test.beforeEach(async ({ page }) => {
  await loginViaUi(page);
});

test('acquisition pipeline list fits the viewport', async ({ page }) => {
  await page.goto('/admin/acquisition/all');
  await expect(page.getByText('Acquisition Pipeline').first()).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test('acquisition detail keeps stage actions reachable', async ({ page }) => {
  await page.goto(`/admin/acquisition/${acqId}`);
  await expect(page.getByText('Pending Review', { exact: true }).first()).toBeVisible();
  const accept = page.getByRole('button', { name: '✅ Accept — Schedule Inspection' });
  await accept.scrollIntoViewIfNeeded();
  await expect(accept).toBeVisible();
  const hold = page.getByRole('button', { name: '⏸️ Put On Hold' });
  await hold.scrollIntoViewIfNeeded();
  await expect(hold).toBeInViewport();
  await expectNoHorizontalOverflow(page);
});

test('sales pipeline list fits the viewport', async ({ page }) => {
  await page.goto('/admin/sales/all');
  await expect(page.getByText('Sales Pipeline').first()).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test('sales deal detail keeps quick actions usable', async ({ page }) => {
  await page.goto(`/admin/sales/${dealId}`);
  await expect(page.getByText('Active Leads', { exact: true }).first()).toBeVisible();
  const move = page.locator('select').filter({ has: page.locator('option', { hasText: '📋 Move Stage…' }) });
  await move.scrollIntoViewIfNeeded();
  await expect(move).toBeInViewport();
  await move.selectOption({ label: 'Site Visits' });
  await expect(page.getByText('Move deal to Site Visits?')).toBeVisible();
  await page.getByRole('button', { name: 'Cancel', exact: true }).first().click();
  await expect(page.getByRole('button', { name: '📅 Schedule Site Visit' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});
