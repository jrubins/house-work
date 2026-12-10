import { expect, test, unique } from './fixtures.ts';

test('a new user sets up their home', async ({ page, capture }) => {
  const name = unique('Linden Lane');
  await page.goto('/');

  await expect(page.getByRole('heading', { name: 'Set up your home' })).toBeVisible();
  await capture('welcome');

  await page.getByLabel('Home name').fill(name);
  await page.getByLabel('Year built').fill('1978');
  await page.getByLabel('Your name').fill('Jo');
  await page.getByRole('button', { name: 'Create home' }).click();

  await expect(page.getByRole('banner').getByText(name)).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 1, name: 'What would you like to do?' }),
  ).toBeVisible();
  await expect(page.getByText('Nothing needs you right now')).toBeVisible();
  await capture('now-empty');
});

test('explains what a home setup needs', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Create home' }).click();

  await expect(page.getByText('Give the home a name')).toBeVisible();
  await expect(page.getByText('Enter your name')).toBeVisible();
});

test('House and History total the work and show what is wearing out', async ({
  page,
  house,
  capture,
}) => {
  const home = await house.home();
  const basement = await house.room(home.id, 'Basement');
  const vendor = await house.vendor(home.id, 'Northside Heating');
  const heater = await house.component(home.id, {
    name: 'Water heater',
    roomId: basement.id,
    installedOn: '2015-03-12',
    expectedLifeYears: 12,
  });
  await house.project(home.id, {
    title: 'Furnace replaced',
    category: 'hvac',
    completedOn: '2026-11-14',
    costCents: '6,850',
    roomId: basement.id,
    vendorId: vendor.id,
  });
  await house.project(home.id, {
    title: 'Anode rod replaced',
    completedOn: '2025-02-01',
    costCents: '285',
    components: [{ componentId: heater.id, action: 'serviced' }],
  });

  await page.goto(`/homes/${home.id}/house`);
  await expect(page.getByRole('link', { name: /Water heater/ })).toContainText('Wearing out');
  await expect(page.getByRole('img', { name: /years of about 12 years/ })).toBeVisible();

  await page.goto(`/homes/${home.id}/history`);
  await expect(page.getByRole('button', { name: /Furnace replaced/ })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Years' })).toContainText('$6,850');
  await page.getByText('Spending by year').click();
  await expect(page.getByRole('img', { name: 'Money spent per year' })).toBeVisible();
  await capture('history-spending');
});
