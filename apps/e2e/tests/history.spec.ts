import { expect, test, unique } from './fixtures.ts';

test('shows jobs a year at a time, opens one in place, and filters by search and owed', async ({
  page,
  house,
  capture,
}) => {
  const home = await house.home();
  const roof = unique('Roof replaced');
  const faucet = unique('Kitchen faucet');
  const gutters = unique('Gutter cleaning');
  await house.project(home.id, {
    title: roof,
    category: 'roof_exterior',
    completedOn: '2024-08-20',
    costCents: '14,500.00',
  });
  await house.project(home.id, { title: faucet, completedOn: '2025-03-02', costCents: '320.00' });
  await house.project(home.id, {
    title: gutters,
    completedOn: '2025-10-11',
    costCents: '180.00',
    amountPaidCents: '100.00',
  });

  await page.goto(`/homes/${home.id}/history`);
  const year2025 = page.getByRole('region', { name: '2025' });
  await expect(year2025.getByRole('button', { name: new RegExp(faucet) })).toBeVisible();
  await expect(year2025.getByRole('button', { name: new RegExp(gutters) })).toContainText(
    '$80 owed',
  );
  await expect(
    page.getByRole('region', { name: '2024' }).getByRole('button', { name: new RegExp(roof) }),
  ).toContainText('$14,500');
  await expect(
    page.getByRole('navigation', { name: 'Years' }).getByRole('link', { name: /2025/ }),
  ).toContainText('2 jobs · $500');
  await capture('history-timeline');

  // A job opens in place into a card, with a link through to the job itself.
  const roofRow = page.getByRole('button', { name: new RegExp(roof) });
  await roofRow.click();
  await expect(roofRow).toHaveAttribute('aria-expanded', 'true');
  await expect(
    page.getByRole('region', { name: '2024' }).getByText('Roof & exterior'),
  ).toBeVisible();
  await capture('history-expanded');
  await page.getByRole('link', { name: new RegExp(`Open job: ${roof}`) }).click();
  await expect(page.getByRole('heading', { level: 1, name: roof })).toBeVisible();
  await page.goBack();

  await page.getByLabel('Search history').fill('faucet');
  await expect(page.getByRole('button', { name: new RegExp(faucet) })).toBeVisible();
  await expect(page.getByRole('button', { name: new RegExp(roof) })).toHaveCount(0);

  await page.getByLabel('Search history').fill('');
  await page.getByRole('button', { name: 'Owed', exact: true }).click();
  await expect(page.getByRole('button', { name: new RegExp(gutters) })).toBeVisible();
  await expect(page.getByRole('button', { name: new RegExp(faucet) })).toHaveCount(0);
  // The filter lives in the URL.
  await page.reload();
  await expect(page.getByRole('button', { name: 'Owed', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});
