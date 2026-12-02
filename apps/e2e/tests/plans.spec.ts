import { expect, test, unique } from './fixtures.ts';

test('adds a membership covering a component, and links the vendor’s jobs to it', async ({
  page,
  house,
  api,
  capture,
}) => {
  const home = await house.home();
  const vendor = await house.vendor(home.id, unique('Graystone Mechanical'));
  const furnace = await house.component(home.id, { name: unique('Furnace'), category: 'hvac' });

  await page.goto(`/homes/${home.id}/plans`);
  await page.getByRole('button', { name: 'Add plan' }).click();
  await page.getByLabel('Plan name').fill('Comfort Club');
  await page.getByLabel('Vendor').selectOption(String(vendor.id));
  await page.getByLabel('Started').fill('2025-07-15');
  await page.getByLabel('Price').fill('189.00');
  await page.getByLabel('Billed').selectOption('yearly');
  await page.getByLabel('Visits per term').fill('2');
  await page.getByLabel('A visit is a').fill('tune-up');
  await page.getByLabel('Member discount (%)').fill('15');
  await page.getByLabel(furnace.name).check();
  await page.getByRole('button', { name: 'Add plan' }).click();

  const card = page.getByRole('article', { name: 'Comfort Club' });
  await expect(card.getByText('2 tune-ups a term (0 used)')).toBeVisible();
  await expect(card.getByRole('link', { name: furnace.name })).toBeVisible();
  await capture('plans');

  await page.goto(`/homes/${home.id}/components/${furnace.id}`);
  await expect(page.getByText(/Covered by Comfort Club/)).toBeVisible();

  const res = await api.post(`/homes/${home.id}/projects`, {
    data: {
      title: unique('Fall tune-up'),
      category: 'hvac',
      completedOn: '2025-10-14',
      vendorId: vendor.id,
      planVisit: true,
    },
  });
  expect(res.ok()).toBe(true);
  const job = (await res.json()) as { id: number };
  await page.goto(`/homes/${home.id}/projects/${job.id}`);
  await expect(
    page.getByText(/Member job under Comfort Club · used an included visit/),
  ).toBeVisible();
});
