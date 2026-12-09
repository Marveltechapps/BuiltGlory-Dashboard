import { expect, test, type Page } from '@playwright/test';
import { ensureE2EAdmins } from './helpers/api';
import { newCustomer, samplePdf, samplePng, submitSellRequest, verifiedKyc, type Customer } from './helpers/customer';
import { closeDb, count, findById, oid } from './helpers/db';
import { LIMITED_EMAIL, LIMITED_PASSWORD } from './helpers/env';
import { loginViaUi } from './helpers/ui';

const today = () => new Date().toISOString().slice(0, 10);

/** Inputs in the stage forms sit under a sibling <label>; target them by that visible label text. */
const field = (page: Page, label: string) =>
  page.locator(`xpath=//label[contains(normalize-space(.), "${label}")]/following-sibling::input[1]`).first();

async function acquisitionStage(id: string) {
  return (await findById('acquisitions', id))?.stage;
}

async function expectStage(page: Page, id: string, stage: string, label: string) {
  await expect.poll(() => acquisitionStage(id), { timeout: 20_000 }).toBe(stage);
  await page.goto(`/admin/acquisition/${id}`);
  await expect(page.getByText(label, { exact: true }).first()).toBeVisible();
}

/** Seller submits a listing; the admin opens it and accepts it for acquisition through the dashboard. */
async function acceptForAcquisition(page: Page, sellId: string) {
  await page.goto(`/admin/enquiries/sell/${sellId}`);
  const accept = page.getByRole('button', { name: /Accept for Acquisition/ }).first();
  await expect(accept).toBeEnabled();
  await accept.click();
  const confirm = page.getByRole('button', { name: /^(Confirm|Accept anyway)$/ });
  await confirm.click();
  await expect(page.getByText(/BG-ACQ-.+ is linked to this listing/)).toBeVisible();
  await page.getByRole('button', { name: 'Open acquisition' }).click();
  await expect(page).toHaveURL(/\/admin\/acquisition\/[a-f0-9]{24}$/);
  return page.url().split('/').pop() as string;
}

test.describe.serial('Sell → Acquisition pipeline (dashboard UI)', () => {
  let adminToken = '';
  let seller: Customer;
  let sellId = '';
  let acqId = '';

  test.beforeAll(async () => {
    adminToken = (await ensureE2EAdmins()).accessToken;
    seller = await newCustomer('E2E Pipeline Seller');
    await verifiedKyc(seller, adminToken);
    const sell = await submitSellRequest(seller, `E2E Sell Villa ${Date.now()}`);
    sellId = String(sell._id || sell.id);
  });

  test.afterAll(closeDb);

  test.beforeEach(async ({ page }) => {
    page.on('dialog', (dialog) => dialog.accept());
    await loginViaUi(page);
  });

  test('sell request is persisted and listed for review', async ({ page }) => {
    const doc = await findById('sellRequests', sellId);
    expect(String(doc.sellerId)).toBe(seller.userId);
    expect(doc.photos).toHaveLength(5);
    await page.goto('/admin/enquiries/sell');
    await expect(page.getByText(doc.propertyTitle).first()).toBeVisible();
  });

  test('Accept for Acquisition creates one linked pending_review acquisition', async ({ page }) => {
    acqId = await acceptForAcquisition(page, sellId);
    const acq = await findById('acquisitions', acqId);
    expect(acq).toEqual(expect.objectContaining({ stage: 'pending_review', isOpen: true }));
    expect(String(acq.sellRequestId)).toBe(sellId);
    const sell = await findById('sellRequests', sellId);
    expect(sell.status).toBe('accepted');
    expect(String(sell.acquisitionId)).toBe(acqId);
    expect(await count('acquisitions', { sellRequestId: oid(sellId) })).toBe(1);
    // Accepting again is not offered once accepted, and the record is not duplicated by refreshes.
    await page.goto(`/admin/enquiries/sell/${sellId}`);
    await page.reload();
    await expect(page.getByRole('button', { name: /Accept for Acquisition/ }).first()).toBeDisabled();
    await page.goto('/admin/acquisition/all');
    expect(await count('acquisitions', { sellRequestId: oid(sellId) })).toBe(1);
  });

  test('pending_review → site_inspection', async ({ page }) => {
    await page.goto(`/admin/acquisition/${acqId}`);
    await page.getByRole('button', { name: '✅ Accept — Schedule Inspection' }).click();
    const confirm = page.getByRole('button', { name: 'Confirm & Move to Inspection' });
    await page.getByPlaceholder('Inspector name *').fill('');
    await expect(confirm).toBeDisabled();
    await page.getByPlaceholder('Inspector name *').fill('E2E Inspector');
    await page.locator('input[type="date"]').first().fill(today());
    await confirm.click();
    await expectStage(page, acqId, 'site_inspection', 'Site Inspection');
  });

  test('site_inspection → valuation', async ({ page }) => {
    await page.goto(`/admin/acquisition/${acqId}`);
    await page.getByPlaceholder('Inspector name *').fill('E2E Inspector');
    await page.locator('input[type="date"]').first().fill(today());
    await page.getByRole('button', { name: /^(Schedule Inspection|Save Reschedule)$/ }).click();
    await page.getByRole('button', { name: 'Mark Inspection Complete' }).click();
    await page.getByRole('button', { name: 'Save Inspection Report' }).click();
    await expect(page.getByText('Select overall condition')).toBeVisible();
    await page.getByRole('button', { name: 'Good', exact: true }).click();
    await page.getByRole('button', { name: 'No', exact: true }).click();
    await page.getByPlaceholder(/Describe property condition/).fill('Well maintained, clear access road.');
    await page.getByRole('button', { name: 'Proceed ✅' }).click();
    await page.getByRole('button', { name: 'Save Inspection Report' }).click();
    await page.getByRole('button', { name: '✅ Move to Valuation' }).click();
    await expectStage(page, acqId, 'valuation', 'Valuation');
  });

  test('valuation → negotiation (valuation amount is required)', async ({ page }) => {
    await page.goto(`/admin/acquisition/${acqId}`);
    await expect(page.getByText('Save valuation to proceed')).toBeVisible();
    const save = page.getByRole('button', { name: /^(Save|Update) Valuation$/ });
    await field(page, 'Valued by').fill('E2E Valuers LLP');
    await field(page, 'Valuation date').fill(today());
    await field(page, 'Current Market Value').fill('8800000');
    await expect(save).toBeDisabled();
    await field(page, 'Offer Price').fill('8000000');
    await save.click();
    await expect.poll(async () => (await findById('acquisitions', acqId))?.builtgloryOffer, { timeout: 15_000 }).toBe(8_000_000);
    await page.getByRole('button', { name: '💬 Start Negotiation with Seller' }).click();
    await expect(page.getByText(/Move to negotiation with offer of/)).toBeVisible();
    await page.getByRole('button', { name: 'Confirm', exact: true }).click();
    await expectStage(page, acqId, 'negotiation', 'Negotiation');
    const acq = await findById('acquisitions', acqId);
    expect(acq.negotiation?.deadline).toBeTruthy();
  });

  test('negotiation → token_to_seller with agreed price', async ({ page }) => {
    await page.goto(`/admin/acquisition/${acqId}`);
    await page.getByRole('button', { name: '+ Make Offer' }).click();
    await page.getByRole('button', { name: 'Seller', exact: true }).click();
    await page.getByPlaceholder('Amount (₹) *').fill('8300000');
    await page.getByRole('button', { name: 'Save Offer' }).click();
    await page.getByRole('button', { name: '✅ Deal Agreed — Move to Token Payment' }).click();
    const review = page.getByRole('button', { name: 'Review & Confirm Price' });
    await page.getByPlaceholder('Final agreed price (₹) *').fill('');
    await expect(review).toBeDisabled();
    await page.getByPlaceholder('Final agreed price (₹) *').fill('8200000');
    await review.click();
    await page.getByRole('button', { name: /^Confirm Price ₹/ }).click();
    await expectStage(page, acqId, 'token_to_seller', 'Token to Seller');
    expect((await findById('acquisitions', acqId)).agreedPrice).toBe(8_200_000);
  });

  test('token_to_seller → documentation after recording the seller token', async ({ page }) => {
    await page.goto(`/admin/acquisition/${acqId}`);
    await expect(page.getByText('Record token payment to proceed')).toBeVisible();
    await page.getByRole('button', { name: '1% = ' }).click();
    await page.getByRole('button', { name: 'UPI', exact: true }).click();
    await field(page, 'UTR / Reference number').fill('E2E-UTR-SELLER-001');
    await field(page, 'Payment date').fill(today());
    await page.getByRole('button', { name: 'Record Token Payment' }).click();
    await expect(page.getByText('BUILTGLORY — Token Receipt')).toBeVisible();
    await expect.poll(async () => (await findById('acquisitions', acqId))?.token?.paid, { timeout: 15_000 }).toBe(true);
    await page.getByRole('button', { name: '📄 Move to Documentation' }).click();
    await expect(page.getByText(/Move to documentation stage\?/)).toBeVisible();
    await page.getByRole('button', { name: 'Confirm', exact: true }).click();
    await expectStage(page, acqId, 'documentation', 'Documentation');
  });

  test('documentation → seller_payout after required documents and legal verification', async ({ page }) => {
    await page.goto(`/admin/acquisition/${acqId}`);
    await page.getByText('Freehold / Ownership Land', { exact: true }).click();
    await page.getByRole('button', { name: 'Confirm — Freehold Property' }).click();
    await expect(page.getByText('Ownership type confirmed').first()).toBeVisible();

    const moveNext = page.getByRole('button', { name: '💰 Move to Seller Payout' });
    const saleDeed = page.locator('div.border-b').filter({ has: page.locator('p', { hasText: /^Sale Deed$/ }) }).last();
    await saleDeed.getByRole('button', { name: 'Set as Required' }).click();
    await expect(saleDeed.getByText('Required ✅')).toBeVisible();
    await expect(moveNext).toBeDisabled();
    await saleDeed.getByRole('button', { name: 'Add File' }).click();
    await saleDeed.getByRole('button', { name: '📎 Admin Upload' }).click();
    await saleDeed.getByPlaceholder('e.g. EC 2010-2023, Sale Deed 1995, Latest copy...').fill('Sale Deed 2004 certified copy');
    await saleDeed.locator('input[type="file"]').setInputFiles(samplePdf());
    await expect(page.getByText('File added by admin').first()).toBeVisible();
    await saleDeed.getByRole('button', { name: 'Verify', exact: true }).click();
    await expect(page.getByText('✅ All required documents verified!').first()).toBeVisible();

    const legal = page.locator('#legal-verification-card');
    await legal.getByPlaceholder('e.g. Adv. Ramesh Kumar').fill('Adv. E2E Counsel');
    await legal.getByPlaceholder('e.g. KAR/1234/2010').fill('bad-format');
    await legal.getByPlaceholder('+91 98765 43210').fill('+91 98765 43210');
    await legal.getByRole('button', { name: 'Assign Advocate' }).click();
    await expect(legal.locator('p.text-red-600', { hasText: /Format: STATE\/NUMBERS\/YEAR/ })).toBeVisible();
    await expect(legal.getByRole('button', { name: 'Assign Advocate' })).toBeVisible();
    await legal.getByPlaceholder('e.g. KAR/1234/2010').fill('TN/1234/2015');
    await legal.getByRole('button', { name: 'Assign Advocate' }).click();
    await expect(legal.getByText('Change Advocate')).toBeVisible();
    await expect(legal.getByText('Adv. E2E Counsel', { exact: true })).toBeVisible();
    for (const label of [
      'Registration Records verified', 'Revenue Records verified', 'Approvals & Planning verified', 'Tax & Utility Records verified',
      'Loan & Encumbrance verified', 'Court Records verified', 'Government Acquisition Records verified', 'Ownership type documents verified',
    ]) {
      await legal.getByLabel(label).check();
    }
    await legal.locator('input[type="file"]').setInputFiles(samplePdf());
    await expect(legal.getByText('Certificate Uploaded ✅')).toBeVisible();
    await legal.getByRole('button', { name: '✅ Mark Verification Complete' }).click();
    await expect(page.getByText(/Legal verification complete!/).first()).toBeVisible();

    await moveNext.click();
    await expect(page.getByText('All required documents verified. Move to seller payout?')).toBeVisible();
    await page.getByRole('button', { name: 'Confirm', exact: true }).click();
    await expectStage(page, acqId, 'seller_payout', 'Seller Payout');
    const documentation = (await findById('acquisitions', acqId)).documentation;
    expect(documentation).toEqual(expect.objectContaining({ ownership_verified: true, encumbrance_clear: true }));
  });

  test('seller_payout → acquired after the final payment', async ({ page }) => {
    await page.goto(`/admin/acquisition/${acqId}`);
    await expect(page.getByText('Record final payment to mark property as acquired')).toBeVisible();
    await page.getByRole('button', { name: 'UPI', exact: true }).click();
    await field(page, 'UTR / Reference number').fill('E2E-UTR-PAYOUT-001');
    await field(page, 'Payment date').fill(today());
    const record = page.getByRole('button', { name: 'Record Final Payment' });
    const payoutCard = page.locator('div').filter({ has: record }).filter({ has: page.locator('input[type="file"]') }).last();
    await payoutCard.locator('input[type="file"]').setInputFiles(samplePng());
    await record.click();
    await expect.poll(async () => (await findById('acquisitions', acqId))?.payout?.finalPayment?.reference, { timeout: 15_000 }).toBe('E2E-UTR-PAYOUT-001');
    await expect(page.getByText('Final payment recorded')).toBeVisible();
    await page.getByRole('button', { name: '🏠 Mark as Acquired' }).click();
    await expect(page.getByText('Mark as owned by Builtglory?')).toBeVisible();
    await page.getByRole('button', { name: '✅ Confirm Acquisition' }).click();
    await expectStage(page, acqId, 'acquired', 'Acquired');
    expect((await findById('sellRequests', sellId)).status).toBe('sold');
    expect((await findById('acquisitions', acqId)).payout.completed).toBe(true);
  });

  test('acquired asset is added to Properties as a draft listing', async ({ page }) => {
    await page.goto(`/admin/acquisition/${acqId}`);
    await expect(page.getByText('🏠 Property Acquired!')).toBeVisible();
    await field(page, 'Selling price').fill('9400000');
    await page.getByRole('button', { name: 'Add to Properties' }).click();
    await expect(page.getByText('Property added to listings').first()).toBeVisible();
    const acq = await findById('acquisitions', acqId);
    expect(acq.propertyId).toBeTruthy();
    const property = await findById('properties', String(acq.propertyId));
    expect(property).toEqual(expect.objectContaining({ status: 'draft', source: 'acquired', price: 9_400_000, type: 'villa' }));
    expect(String(property.acquisitionId)).toBe(acqId);
  });

  test('rejected → reconsidered, and on_hold → resumed to the held stage', async ({ page }) => {
    const sell = await submitSellRequest(seller, `E2E Branch Villa ${Date.now()}`);
    const branchSellId = String(sell._id || sell.id);
    const id = await acceptForAcquisition(page, branchSellId);

    // Reject from the Actions card: the reason is mandatory.
    await page.getByRole('button', { name: '❌ Reject', exact: true }).click();
    await page.getByRole('button', { name: 'Confirm Reject' }).first().click();
    await expect(page.getByText('Rejection reason is required').first()).toBeVisible();
    expect(await acquisitionStage(id)).toBe('pending_review');
    await page.locator('select').filter({ has: page.locator('option', { hasText: 'Select reason' }) }).first().selectOption({ label: 'Price too high' });
    await page.getByPlaceholder('Additional notes').fill('Asking far above valuation');
    await page.getByRole('button', { name: 'Confirm Reject' }).first().click();
    await expectStage(page, id, 'rejected', 'Rejected');
    let acq = await findById('acquisitions', id);
    expect(acq.isOpen).toBe(false);
    expect(acq.rejectionReason).toContain('Price too high');
    expect((await findById('sellRequests', branchSellId)).status).toBe('rejected');
    await expect(page.getByText('❌ Property Rejected')).toBeVisible();

    await page.getByRole('button', { name: '♻️ Move Back to Pending Review' }).click();
    await page.getByRole('button', { name: 'Confirm', exact: true }).click();
    await expectStage(page, id, 'pending_review', 'Pending Review');
    acq = await findById('acquisitions', id);
    expect(acq).toEqual(expect.objectContaining({ isOpen: true, rejectionReason: null }));
    expect((await findById('sellRequests', branchSellId)).status).toBe('under_review');

    // Hold from pending_review and resume to it.
    await page.getByRole('button', { name: '⏸️ Put On Hold' }).click();
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByText('Hold reason is required').first()).toBeVisible();
    await page.getByPlaceholder('Why is this on hold?').fill('Seller travelling abroad');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expectStage(page, id, 'on_hold', 'On Hold');
    expect((await findById('acquisitions', id)).onHoldReason).toBe('Seller travelling abroad');
    await expect(page.getByText('⏸️ Property On Hold')).toBeVisible();
    const resume = page.locator('#resume-stage-select');
    await resume.selectOption('');
    await resume.selectOption({ label: 'Pending Review' });
    await expect(page.getByText('Resume from Pending Review?')).toBeVisible();
    await page.getByRole('button', { name: 'Confirm', exact: true }).click();
    await expectStage(page, id, 'pending_review', 'Pending Review');
    acq = await findById('acquisitions', id);
    expect(acq.onHoldReason).toBeNull();
    expect(acq.stageHistory.map((h: { to: string }) => h.to)).toEqual(['rejected', 'pending_review', 'on_hold', 'pending_review']);
    expect(await count('acquisitions', { sellRequestId: oid(branchSellId) })).toBe(1);
  });
});

test.describe('Acquisition permissions (dashboard UI)', () => {
  test('a limited admin cannot open the acquisition pipeline', async ({ page }) => {
    await ensureE2EAdmins();
    await loginViaUi(page, LIMITED_EMAIL, LIMITED_PASSWORD);
    await page.goto('/admin/acquisition/all');
    await expect(page).not.toHaveURL(/\/admin\/acquisition\//);
  });
});
