import { expect, test, unique } from './fixtures.ts';

test('runs a rental: periods, a lease with a broker, rent, a request and documents', async ({
  page,
  house,
  api,
  capture,
}) => {
  const home = await house.home();
  const broker = await house.vendor(home.id, unique('Harbor Realty'));
  const tenant = unique('Sam Okafor');

  await page.goto(`/homes/${home.id}/rental`);
  await page.getByRole('button', { name: 'Edit' }).click();
  await page.getByRole('button', { name: 'Add a period' }).click();
  await page.getByLabel('From').fill('2016-05-01');
  await page.getByLabel('Until').fill('2022-08-15');
  await page.getByRole('button', { name: 'Add a period' }).click();
  await page.getByLabel('From').nth(1).fill('2022-09-01');
  await page.getByRole('button', { name: 'Save periods' }).click();
  await expect(page.getByRole('button', { name: 'Save periods' })).toHaveCount(0);
  await expect(page.getByText('Rented out')).toBeVisible();

  await page.getByRole('button', { name: 'Add lease' }).click();
  await page.getByLabel('Tenant 1', { exact: true }).fill(tenant);
  await page.getByLabel('Starts').fill('2025-09-01');
  await page.getByLabel('Ends', { exact: true }).fill('2026-08-31');
  await page.getByLabel('Monthly rent').fill('3,200.00');
  await page.getByLabel('Security deposit').fill('3,200.00');
  await page.getByLabel('Broker', { exact: true }).selectOption(String(broker.id));
  await page.getByLabel('Broker fee').fill('3,200.00');
  await page.getByRole('button', { name: 'Add lease' }).click();
  const lease = page.getByRole('article', { name: `Lease: ${tenant}` });
  await expect(lease.getByText('$3,200 a month', { exact: true })).toBeVisible();

  await lease.getByRole('button', { name: `Record rent from ${tenant}` }).click();
  await page.getByLabel('Received').fill('2025-09-01');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(lease.getByText('$3,200', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Log request' }).click();
  await page.getByLabel('What they asked for').fill('Dishwasher leaks');
  await page.getByRole('button', { name: 'Log request' }).click();
  await expect(page.getByText('Dishwasher leaks')).toBeVisible();
  await capture('rental');

  const doc = await api.post(`/homes/${home.id}/documents`, {
    data: {
      documents: [
        {
          kind: 'insurance',
          name: 'Landlord policy',
          url: 'https://drive.google.com/file/d/policy/view',
          expiresOn: new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10),
        },
      ],
    },
  });
  expect(doc.ok()).toBe(true);
  await page.goto(`/homes/${home.id}`);
  await expect(page.getByRole('region', { name: /Tenant requests to handle/ })).toBeVisible();
  await expect(page.getByRole('region', { name: /Documents expiring/ })).toBeVisible();

  await page.getByText('More', { exact: true }).click();
  await page.getByRole('link', { name: 'Documents' }).click();
  await expect(page.getByRole('link', { name: 'Landlord policy' })).toBeVisible();
});
