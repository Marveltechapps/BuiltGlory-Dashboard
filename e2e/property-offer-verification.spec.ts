import { expect, test } from '@playwright/test';
import { api, ensureE2EAdmins } from './helpers/api';
import { loginViaUi } from './helpers/ui';

test.describe('Properties · offer and verification editor', () => {
  let token = '';
  let propertyId = '';

  test.beforeAll(async () => {
    token = (await ensureE2EAdmins()).accessToken;
    const created = await api('/api/v1/admin/properties', {
      method: 'POST',
      token,
      body: JSON.stringify({
        title: `E2E Offer Villa ${Date.now()}`,
        type: 'villa',
        status: 'reserved',
        price: 9_500_000,
        address: { locality: 'Saravanampatti', city: 'Coimbatore', state: 'Tamil Nadu', pincode: '641035' },
      }),
    });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    propertyId = String(created.body.data._id || created.body.data.id);
  });

  test.afterAll(async () => {
    if (!propertyId) return;
    await api(`/api/v1/admin/properties/${propertyId}`, { method: 'DELETE', token });
    await api(`/api/v1/admin/properties/${propertyId}/permanent`, { method: 'DELETE', token });
  });

  test('admin adds an offer, passes checks and verifies; it persists to the API', async ({ page }) => {
    await loginViaUi(page);
    await page.goto(`/admin/properties/${propertyId}`);
    await expect(page.getByText('Listing Offer')).toBeVisible();
    await expect(page.getByText('No offer on this listing')).toBeVisible();

    await page.getByRole('button', { name: '+ Add offer' }).click();
    await page.getByPlaceholder('e.g. Festive price').fill('Festive price');
    await page.getByPlaceholder('9500000').fill('9000000');
    await page.getByRole('button', { name: 'Save offer' }).click();
    await expect(page.getByText('Live', { exact: true })).toBeVisible();

    const verifyButton = page.locator('#property-verification').getByRole('button', { name: '✓ Mark as Verified' });
    await expect(verifyButton).toBeDisabled();
    for (const label of ['Title check', 'Legal check', 'Site check']) {
      await page.getByLabel(`${label} status`).selectOption('passed');
    }
    await page.getByLabel('Title check notes').fill('EC clean for 30 years');
    await page.getByRole('button', { name: 'Save checks' }).click();
    await expect(verifyButton).toBeEnabled();
    await verifyButton.click();
    await expect(page.getByText(/Verified badge live/)).toBeVisible();

    await page.reload();
    await expect(page.getByText('🏷️ Festive price').first()).toBeVisible();
    await expect(page.getByText(/Verified badge live/)).toBeVisible();
    await expect(page.getByLabel('Title check notes')).toHaveValue('EC clean for 30 years');

    const stored = await api(`/api/v1/admin/properties/${propertyId}`, { token });
    expect(stored.body.data.offer).toMatchObject({ label: 'Festive price', price: 9_000_000 });
    expect(stored.body.data.verification).toMatchObject({
      isVerified: true,
      title: { status: 'passed', notes: 'EC clean for 30 years' },
      legal: { status: 'passed' },
      site: { status: 'passed' },
    });

    await page.getByLabel('Site check status').selectOption('failed');
    await page.getByRole('button', { name: 'Save checks' }).click();
    await expect(page.getByText(/Verified badge shows on app and website once all checks pass/)).toBeVisible();
    await page.getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(page.getByText('No offer on this listing')).toBeVisible();

    const after = await api(`/api/v1/admin/properties/${propertyId}`, { token });
    expect(after.body.data.verification.isVerified).toBe(false);
    expect(after.body.data.offer ?? null).toBeNull();
  });
});
