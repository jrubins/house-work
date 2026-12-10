import { expect, test, unique } from './fixtures.ts';

test('records installments on a job and matches an imported payment', async ({
  page,
  house,
  api,
  capture,
}) => {
  const home = await house.home();
  const title = unique('Heat pump');
  const job = await house.project(home.id, { title, category: 'hvac', costCents: '1,000.00' });

  await page.goto(`/homes/${home.id}/projects/${job.id}`);
  await page.getByRole('button', { name: 'Add payment' }).click();
  await page.getByLabel('Paid on').fill('2026-01-10');
  await page.getByLabel('Amount').fill('600.00');
  await page.getByLabel('Method').selectOption('zelle');
  await page.getByLabel('From account').fill('Joint …7586');
  await page.getByLabel('Reference no.').fill('Z-1');
  await page.getByRole('button', { name: 'Save payment' }).click();
  await expect(page.getByText('Zelle · Joint …7586 · Ref Z-1')).toBeVisible();
  await expect(page.getByText(/\$400 still owed/)).toBeVisible();

  // A payment from a bank export, not yet tied to a job.
  const imported = await api.post(`/homes/${home.id}/payments`, {
    data: {
      payments: [
        { paidOn: '2026-03-02', amountCents: '400.00', method: 'check', methodDetail: '1042' },
      ],
    },
  });
  expect(imported.ok()).toBe(true);
  // Added behind the page's back (as Claude would), so load the Now page afresh.
  await page.goto(`/homes/${home.id}`);
  await page.getByText(/^Fill in later/).click();
  const toMatch = page.getByRole('region', { name: /Payments to match/ });
  await toMatch.getByLabel('Job for the $400 payment on Mar 2, 2026').selectOption(String(job.id));
  await capture('todos-payments-to-match');
  await toMatch.getByRole('button', { name: 'Match' }).click();
  await expect(page.getByRole('region', { name: /Payments to match/ })).toHaveCount(0);

  await page.goto(`/homes/${home.id}/projects/${job.id}`);
  await expect(page.getByText(/Paid \$1,000 in 2 payments · paid off Mar 2, 2026/)).toBeVisible();
  await capture('project-payments');
});
