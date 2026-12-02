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

  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  await expect(page.getByRole('main').getByText('Built 1978')).toBeVisible();
  await expect(page.getByText('Nothing logged yet.')).toBeVisible();
  await capture('overview-empty');
});

test('explains what a home setup needs', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Create home' }).click();

  await expect(page.getByText('Give the home a name')).toBeVisible();
  await expect(page.getByText('Enter your name')).toBeVisible();
});

test('the overview totals the work and shows what is wearing out', async ({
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

  await page.goto(`/homes/${home.id}`);

  await expect(page.getByText('$7,135')).toBeVisible();
  await expect(page.getByRole('link', { name: /Furnace replaced/ })).toBeVisible();
  await expect(page.getByRole('meter', { name: 'Water heater age' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Money spent per year' })).toBeVisible();
  await capture('overview');
});
