import { expect, test, type Page } from '@playwright/test';
import { ensureE2EAdmins } from './helpers/api';
import { listedProperty, newCustomer, samplePdf, samplePng, submitBuyEnquiry, verifiedKyc, type Customer } from './helpers/customer';
import { closeDb, count, findById, findOne, insertOne, oid } from './helpers/db';
import { API_URL, LIMITED_EMAIL, LIMITED_PASSWORD } from './helpers/env';
import { loginViaUi } from './helpers/ui';

const IST_OFFSET_MS = 330 * 60_000;
/** Visit dates and times are IST on the backend (`utils/visitTime.js`); the browser below runs in IST too. */
const istParts = (at: Date) => {
  const iso = new Date(at.getTime() + IST_OFFSET_MS).toISOString();
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) };
};
const today = () => istParts(new Date()).date;
const LISTED = 9_000_000;
const AGREED = 8_800_000;
const TOKEN = AGREED * 0.01;

/** Inputs in the stage forms sit under a sibling <label>; target them by that visible label text. */
const field = (page: Page, label: string) =>
  page.locator(`xpath=//label[contains(normalize-space(.), "${label}")]/following-sibling::input[1]`).first();

const dealStage = async (id: string) => (await findById('salesDeals', id))?.stage;

async function expectStage(page: Page, id: string, stage: string, label: string) {
  await expect.poll(() => dealStage(id), { timeout: 20_000 }).toBe(stage);
  await page.goto(`/admin/sales/${id}`);
  await expect(page.getByText(label, { exact: true }).first()).toBeVisible();
}

/** Admin opens the buyer's enquiry and moves it into the sales pipeline through the dashboard. */
async function moveToSalesPipeline(page: Page, enquiryId: string) {
  await page.goto(`/admin/enquiries/buy/${enquiryId}`);
  await page.getByRole('button', { name: 'Move to Sales Pipeline' }).click();
  await expect(page).toHaveURL(/\/admin\/sales\/[a-f0-9]{24}$/);
  return page.url().split('/').pop() as string;
}

async function quickMove(page: Page, id: string, label: string) {
  await page.goto(`/admin/sales/${id}`);
  await page.locator('select').filter({ has: page.locator('option', { hasText: '📋 Move Stage…' }) }).selectOption({ label });
  await expect(page.getByText(`Move deal to ${label}?`)).toBeVisible();
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
}

async function agreeDeal(page: Page, id: string) {
  await page.goto(`/admin/sales/${id}`);
  await page.getByRole('button', { name: '✅ Deal Agreed — Collect Token' }).click();
  await page.getByPlaceholder('Final price (₹) *').fill(String(AGREED));
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expectStage(page, id, 'token_payment', 'Token Payment');
}

async function recordToken(page: Page, id: string, reference: string) {
  await page.goto(`/admin/sales/${id}`);
  await expect(page.getByText('Record token to proceed')).toBeVisible();
  await page.getByRole('button', { name: '1% = ' }).click();
  await page.getByRole('button', { name: 'UPI', exact: true }).click();
  await field(page, 'UTR / Reference number').fill(reference);
  await field(page, 'Payment date').fill(today());
  await page.getByRole('button', { name: 'Record Token Receipt' }).click();
  await expect.poll(async () => (await findById('salesDeals', id))?.financials?.tokenPaid, { timeout: 15_000 }).toBe(true);
}

/** Proof inputs are hidden; scope to the card that owns the submit button. */
const cardFileInput = (page: Page, buttonName: string) =>
  page
    .locator('div')
    .filter({ has: page.getByRole('button', { name: buttonName }) })
    .filter({ has: page.locator('input[type="file"]') })
    .last()
    .locator('input[type="file"]');

test.describe.serial('Buy → Sales pipeline (dashboard UI)', () => {
  test.use({ timezoneId: 'Asia/Kolkata' });
  let adminToken = '';
  let buyer: Customer;
  let propertyId = '';
  let enquiryId = '';
  let dealId = '';
  let visitAt = new Date(0);

  test.beforeAll(async () => {
    adminToken = (await ensureE2EAdmins()).accessToken;
    buyer = await newCustomer('E2E Pipeline Buyer');
    await verifiedKyc(buyer, adminToken);
    propertyId = await listedProperty(adminToken, `E2E Buy Villa ${Date.now()}`, LISTED);
    const enquiry = await submitBuyEnquiry(buyer, propertyId);
    enquiryId = String(enquiry._id || enquiry.id);
  });

  test.afterAll(closeDb);

  test.beforeEach(async ({ page }) => {
    page.on('dialog', (dialog) => dialog.accept());
    await loginViaUi(page);
  });

  test('buy enquiry is persisted and visible to the admin', async ({ page }) => {
    const enquiry = await findById('buyEnquiries', enquiryId);
    expect(enquiry).toEqual(expect.objectContaining({ status: 'new', isOpen: true }));
    expect(String(enquiry.propertyId)).toBe(propertyId);
    expect(String(enquiry.buyerId)).toBe(buyer.userId);
    expect(enquiry.dealId ?? null).toBeNull();
    await page.goto(`/admin/enquiries/buy/${enquiryId}`);
    await expect(page.getByRole('button', { name: 'Move to Sales Pipeline' })).toBeVisible();
  });

  test('Move to Sales Pipeline creates one linked deal and is idempotent', async ({ page }) => {
    dealId = await moveToSalesPipeline(page, enquiryId);
    const deal = await findById('salesDeals', dealId);
    expect(deal).toEqual(expect.objectContaining({ stage: 'active_leads' }));
    expect(String(deal.sourceEnquiryId)).toBe(enquiryId);
    expect(String(deal.buyerId)).toBe(buyer.userId);
    expect(String(deal.propertyId)).toBe(propertyId);
    expect(deal.financials?.offeredPrice).toBe(LISTED);
    expect(String((await findById('buyEnquiries', enquiryId)).dealId)).toBe(dealId);

    // A second click (double submit, or a second admin) lands on the same deal.
    expect(await moveToSalesPipeline(page, enquiryId)).toBe(dealId);
    expect(await count('salesDeals', { sourceEnquiryId: oid(enquiryId), isDeleted: { $ne: true } })).toBe(1);
    await expect(page.getByText('Active Leads', { exact: true }).first()).toBeVisible();
  });

  test('active_leads → site_visits', async ({ page }) => {
    await page.goto(`/admin/sales/${dealId}`);
    await page.getByRole('button', { name: '📅 Schedule Site Visit' }).click();
    const confirm = page.getByRole('button', { name: 'Confirm Visit' });
    await expect(confirm).toBeDisabled();
    // The backend only books future visits; take the next whole minute at least 2 minutes ahead.
    visitAt = new Date(Math.ceil((Date.now() + 2 * 60_000) / 60_000) * 60_000);
    const slot = istParts(visitAt);
    await page.locator('input[type="date"]').first().fill(slot.date);
    await page.locator('input[type="time"]').first().fill(slot.time);
    await confirm.click();
    await expectStage(page, dealId, 'site_visits', 'Site Visits');
    const visit = await findOne('visits', { buyerId: oid(buyer.userId), propertyId: oid(propertyId) });
    const [hour, minute] = slot.time.split(':').map(Number);
    expect(visit.visitTime).toBe(`${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`);
    expect(new Date(visit.visitDate).toISOString().slice(0, 10)).toBe(slot.date);
    // Not yet due, so the dashboard offers no completion.
    await expect(page.getByRole('button', { name: 'Mark Completed' })).toHaveCount(0);
  });

  test('a past visit time is rejected by the backend', async () => {
    const past = istParts(new Date(Date.now() - 60 * 60_000));
    const res = await fetch(`${API_URL}/api/v1/admin/visits`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ buyerId: buyer.userId, propertyId, visitType: 'physical', visitDate: past.date, visitTime: past.time }),
    });
    expect(res.status).toBe(422);
    expect(await res.text()).toMatch(/must be in the future/);
  });

  test('site_visits → negotiation after the visit and feedback', async ({ page }) => {
    // Only the browser clock moves past the booked slot; completion needs feedback, which the backend still enforces.
    await page.clock.install({ time: new Date(visitAt.getTime() + 5 * 60_000) });
    await page.goto(`/admin/sales/${dealId}`);
    await expect(page.getByText('Complete visit and save feedback first')).toBeVisible();
    // The visit confirmed on Active Leads carries over; it is not re-entered here.
    await expect(page.getByRole('button', { name: 'Mark Completed' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Schedule Visit', exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: 'Mark Completed' }).click();
    const save = page.getByRole('button', { name: 'Save Feedback' });
    await expect(save).toBeDisabled();
    await page.getByRole('button', { name: /Very Interested/ }).click();
    await page.getByPlaceholder('How did the visit go?').fill('Liked the layout, wants to discuss price.');
    await page.getByRole('radio', { name: 'Move to Negotiation' }).check();
    await save.click();
    await page.getByRole('button', { name: '💬 Move to Negotiation' }).click();
    await expectStage(page, dealId, 'negotiation', 'Negotiation');
  });

  test('negotiation → token_payment with agreed price', async ({ page }) => {
    await agreeDeal(page, dealId);
    expect((await findById('salesDeals', dealId)).financials.agreedPrice).toBe(AGREED);
  });

  test('token_payment → full_payment is blocked until the token is recorded', async ({ page }) => {
    // Gate enforced by the backend and surfaced in the UI; the deal must not move.
    await quickMove(page, dealId, 'Full Payment');
    await expect(page.getByText(/Record the token payment before moving/).first()).toBeVisible();
    expect(await dealStage(dealId)).toBe('token_payment');

    await recordToken(page, dealId, 'E2E-UTR-BUYER-TOKEN');
    await expect.poll(async () => (await findById('properties', propertyId))?.status, { timeout: 10_000 }).toBe('reserved');
    await page.goto(`/admin/sales/${dealId}`);
    await page.getByRole('button', { name: 'Select Full Payment' }).click();
    await page.getByRole('button', { name: '💳 Move to Full Payment' }).click();
    await expect(page.getByText('Move to full payment collection?')).toBeVisible();
    await page.getByRole('button', { name: 'Confirm', exact: true }).click();
    await expectStage(page, dealId, 'full_payment', 'Full Payment');
    expect((await findById('salesDeals', dealId)).financials).toEqual(expect.objectContaining({ paymentType: 'full', tokenAmount: TOKEN }));
  });

  test('full_payment → documentation after recording the balance with proof', async ({ page }) => {
    await page.goto(`/admin/sales/${dealId}`);
    const record = page.getByRole('button', { name: 'Record Full Payment' });
    await field(page, 'Amount (₹)').fill(String(AGREED - TOKEN));
    await page.getByRole('button', { name: 'UPI', exact: true }).click();
    await field(page, 'UTR / Reference number').fill('E2E-UTR-BUYER-FULL');
    await field(page, 'Payment date').fill(today());
    await expect(record).toBeDisabled();
    await cardFileInput(page, 'Record Full Payment').setInputFiles(samplePng());
    await record.click();
    await expectStage(page, dealId, 'documentation', 'Documentation');
    const financials = (await findById('salesDeals', dealId)).financials;
    expect(financials).toEqual(expect.objectContaining({ paymentType: 'full', totalPaid: AGREED }));
    expect(financials.fullPayment?.reference).toBe('E2E-UTR-BUYER-FULL');
  });

  test('documentation → closed after verified documents', async ({ page }) => {
    await page.goto(`/admin/sales/${dealId}`);
    const markClosed = page.getByRole('button', { name: '🎉 Mark Deal as Closed' });
    await page.getByText('Freehold / Ownership Land', { exact: true }).click();
    await page.getByRole('button', { name: 'Confirm — Freehold Property' }).click();
    await expect(page.getByText(/Ownership type confirmed/).first()).toBeVisible();

    const agreement = page.locator('div.border-b').filter({ has: page.locator('p', { hasText: /^Sale Agreement$/ }) }).last();
    await agreement.getByRole('button', { name: 'Set as Required' }).click();
    await expect(agreement.getByText('Required ✅')).toBeVisible();
    await expect(markClosed).toBeDisabled();
    await agreement.getByRole('button', { name: 'Add File' }).click();
    await agreement.getByRole('button', { name: '📎 Admin Upload' }).click();
    await agreement.getByPlaceholder('e.g. EC 2010-2023, Sale Deed 1995, Latest copy...').fill('Signed sale agreement');
    await agreement.locator('input[type="file"]').setInputFiles(samplePdf());
    await expect(page.getByText('File added by admin').first()).toBeVisible();
    await agreement.getByRole('button', { name: 'Verify', exact: true }).click();
    await expect(markClosed).toBeEnabled();
    await expect.poll(async () => (await findById('salesDeals', dealId))?.documentation?.requiredDocIds, { timeout: 10_000 }).toContain('sale_agreement');

    await markClosed.click();
    await expect(page.getByText('Close this deal?')).toBeVisible();
    await page.getByRole('button', { name: '✅ Close Deal' }).click();
    await expectStage(page, dealId, 'closed', 'Closed');
    const deal = await findById('salesDeals', dealId);
    expect(deal.closedAt).toBeTruthy();
    await expect.poll(async () => (await findById('properties', propertyId))?.status, { timeout: 10_000 }).toBe('sold');
    expect((await findById('buyEnquiries', enquiryId)).status).toBe('closed');
    // Closed deals expose no further moves.
    await expect(page.locator('option', { hasText: '📋 Move Stage…' })).toHaveCount(0);
  });

  test('stage_payment → interior_design → documentation', async ({ page }) => {
    const branchProperty = await listedProperty(adminToken, `E2E Stage Villa ${Date.now()}`, LISTED);
    const branchEnquiry = await submitBuyEnquiry(buyer, branchProperty);
    const id = await moveToSalesPipeline(page, String(branchEnquiry._id || branchEnquiry.id));
    await quickMove(page, id, 'Site Visits');
    await expectStage(page, id, 'site_visits', 'Site Visits');
    await quickMove(page, id, 'Negotiation');
    await expectStage(page, id, 'negotiation', 'Negotiation');
    await agreeDeal(page, id);
    await recordToken(page, id, 'E2E-UTR-STAGE-TOKEN');

    await page.goto(`/admin/sales/${id}`);
    await page.getByRole('button', { name: 'Select Stage Payment' }).click();
    await page.getByRole('button', { name: '📊 Move to Stage Payment' }).click();
    await expect(page.getByText('Move to stage payment plan?')).toBeVisible();
    await page.getByRole('button', { name: 'Confirm', exact: true }).click();
    await expectStage(page, id, 'stage_payment', 'Stage Payment');

    // Milestone plan: every row needs a name, due date and amount, and the amounts must equal the balance.
    const send = page.getByRole('button', { name: 'Send Plan', exact: true });
    const names = page.getByPlaceholder('e.g. Foundation Complete');
    const rows = await names.count();
    expect(rows).toBeGreaterThanOrEqual(3);
    for (let i = 0; i < rows; i += 1) {
      await names.nth(i).fill(`Milestone ${i + 1}`);
      await page.locator('xpath=//label[normalize-space(.)="Due date"]/following-sibling::input[1]').nth(i).fill(today());
    }
    await page.locator('xpath=//label[normalize-space(.)="Amount (₹)"]/following-sibling::input[1]').first().fill('1000');
    await expect(page.getByText(/❌ Must equal/)).toBeVisible();
    await expect(send).toBeDisabled();
    await page.getByRole('button', { name: 'Split balance evenly' }).click();
    await expect(page.getByText('✅ Amounts match')).toBeVisible();
    await send.click();
    await expect.poll(async () => (await findById('salesDeals', id))?.financials?.stagePayment?.milestones?.length, { timeout: 15_000 }).toBe(rows);

    await page.locator('select').filter({ has: page.locator('option', { hasText: 'Select milestone…' }) }).selectOption({ index: 1 });
    await page.getByRole('button', { name: 'UPI', exact: true }).click();
    await field(page, 'UTR / Reference').fill('E2E-UTR-MILESTONE-1');
    await field(page, 'Payment date').fill(today());
    await cardFileInput(page, 'Record Payment').setInputFiles(samplePng());
    await page.getByRole('button', { name: 'Record Payment', exact: true }).click();
    await expect.poll(async () => (await findById('salesDeals', id))?.financials?.stagePayment?.milestones?.[0]?.status, { timeout: 15_000 }).toBe('paid');
    const financials = (await findById('salesDeals', id)).financials;
    expect(financials.totalPaid).toBe(TOKEN + financials.stagePayment.milestones[0].paidAmount);

    await quickMove(page, id, 'Interior Design');
    await expectStage(page, id, 'interior_design', 'Interior Design');
    await page.getByRole('button', { name: "Skip — Buyer doesn't want interior" }).click();
    await expect(page.getByText('Skip interior design and move to documentation?')).toBeVisible();
    await page.getByRole('button', { name: 'Confirm', exact: true }).click();
    await expectStage(page, id, 'documentation', 'Documentation');
    // Unverified documents keep the deal from being closed.
    await expect(page.getByRole('button', { name: '🎉 Mark Deal as Closed' })).toBeDisabled();
    expect((await findById('salesDeals', id)).stageHistory.map((h: { to: string }) => h.to)).toEqual([
      'site_visits', 'negotiation', 'token_payment', 'stage_payment', 'interior_design', 'documentation',
    ]);
  });

  test('lost → re_engagement → active_leads', async ({ page }) => {
    const lostProperty = await listedProperty(adminToken, `E2E Lost Villa ${Date.now()}`, LISTED);
    const lostEnquiry = await submitBuyEnquiry(buyer, lostProperty);
    const lostEnquiryId = String(lostEnquiry._id || lostEnquiry.id);
    const id = await moveToSalesPipeline(page, lostEnquiryId);

    await page.getByRole('button', { name: '❌ Mark as Lost' }).click();
    await page.getByRole('button', { name: 'Confirm', exact: true }).click();
    await expect(page.getByText(/Lost reason is required/).first()).toBeVisible();
    expect(await dealStage(id)).toBe('active_leads');
    await page.locator('select').filter({ has: page.locator('option', { hasText: 'Select reason *' }) }).selectOption({ index: 1 });
    await page.getByPlaceholder('Notes *').fill('Buyer chose another locality');
    await page.getByRole('button', { name: 'Confirm', exact: true }).click();
    await expectStage(page, id, 'lost', 'Lost');
    expect((await findById('salesDeals', id)).lostReason).toContain('Buyer chose another locality');
    expect((await findById('properties', lostProperty)).status).toBe('available');
    await expect(page.locator('option', { hasText: '📋 Move Stage…' })).toHaveCount(0);

    await page.getByRole('button', { name: '♻️ Re-engage Buyer' }).click();
    await expect(page.getByText('Move to re-engagement?')).toBeVisible();
    await page.getByRole('button', { name: 'Confirm', exact: true }).click();
    await expectStage(page, id, 're_engagement', 'Re-engagement');

    await page.getByRole('button', { name: 'Move Back to Active Leads' }).click();
    await page.getByRole('button', { name: 'Confirm', exact: true }).click();
    await expectStage(page, id, 'active_leads', 'Active Leads');
    const deal = await findById('salesDeals', id);
    expect(deal.stageHistory.map((h: { to: string }) => h.to)).toEqual(['lost', 're_engagement', 'active_leads']);
    expect(String((await findById('buyEnquiries', lostEnquiryId)).dealId)).toBe(id);
    expect(await count('salesDeals', { sourceEnquiryId: oid(lostEnquiryId) })).toBe(1);
  });

  test('a token payment submitted during negotiation can only be rejected and leaves the deal alone', async ({ page }) => {
    const strayProperty = await listedProperty(adminToken, `E2E Stray Token Villa ${Date.now()}`, LISTED);
    const strayEnquiry = await submitBuyEnquiry(buyer, strayProperty);
    const id = await moveToSalesPipeline(page, String(strayEnquiry._id || strayEnquiry.id));
    await quickMove(page, id, 'Site Visits');
    await expectStage(page, id, 'site_visits', 'Site Visits');
    await quickMove(page, id, 'Negotiation');
    await expectStage(page, id, 'negotiation', 'Negotiation');

    const now = new Date();
    const reference = `PAY-E2E-STRAY-${Date.now()}`;
    const paymentId = await insertOne('payments', {
      referenceId: reference, userId: oid(buyer.userId), dealId: oid(id), propertyId: oid(strayProperty),
      type: 'token', amount: 250000, currency: 'INR', method: 'bank', gateway: 'escrow', status: 'pending',
      isDeleted: false, createdAt: now, updatedAt: now,
    });

    await page.goto(`/admin/sales/${id}`);
    await expect(page.getByText('Token payment submitted before Token Payment')).toBeVisible();
    await expect(page.getByText(new RegExp(reference))).toBeVisible();

    const verify = await fetch(`${API_URL}/api/v1/admin/payments/${paymentId}/verify`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ decision: 'paid', notes: 'UTR matched' }),
    });
    expect(verify.status).toBe(422);
    expect((await findById('payments', paymentId)).status).toBe('pending');

    await page.getByRole('button', { name: 'Reject payment' }).click();
    await page.getByRole('button', { name: 'Confirm rejection' }).click();
    await expect(page.getByText('Enter a rejection reason. The buyer sees it.')).toBeVisible();
    await page.getByPlaceholder('Reason shown to the buyer *').fill('Paid before the deal was agreed');
    await page.getByRole('button', { name: 'Confirm rejection' }).click();
    await expect(page.getByText('Token payment submitted before Token Payment')).toHaveCount(0);

    const payment = await findById('payments', paymentId);
    expect(payment).toEqual(expect.objectContaining({ status: 'rejected', amount: 250000, rejectionReason: 'Paid before the deal was agreed' }));
    const deal = await findById('salesDeals', id);
    expect(deal.stage).toBe('negotiation');
    expect(deal.financials?.tokenPaid ?? false).toBe(false);
    expect((await findById('properties', strayProperty)).status).toBe('available');
  });
});

test.describe('Sales permissions (dashboard UI)', () => {
  test('a limited admin cannot open the sales pipeline', async ({ page }) => {
    await ensureE2EAdmins();
    await loginViaUi(page, LIMITED_EMAIL, LIMITED_PASSWORD);
    await page.goto('/admin/sales/all');
    await expect(page).not.toHaveURL(/\/admin\/sales\//);
  });
});
