import { expect, test, unique } from './fixtures.ts';

test('answers the home checklist, adding components to rooms', async ({ page, house, capture }) => {
  const home = await house.home();
  const basement = await house.room(home.id, unique('Basement'));
  await house.component(home.id, { name: 'Furnace – 2nd floor', category: 'hvac' });

  await page.goto(`/homes/${home.id}/checklist`);
  // A component added before is already counted.
  await expect(page.getByRole('link', { name: 'Furnace – 2nd floor' })).toBeVisible();

  await page.getByRole('button', { name: 'Have it: Sump pump' }).click();
  await page.getByLabel('Room for the sump pump').selectOption(String(basement.id));
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Sump pump' })).toBeVisible();

  await page.getByRole('button', { name: 'Don’t have: Boiler' }).click();
  await expect(page.getByRole('button', { name: 'Undo: Boiler' })).toBeVisible();
  await expect(page.getByText(/^3 of \d+$/)).toBeVisible();
  await capture('checklist');

  await page.getByRole('link', { name: 'Sump pump' }).click();
  await expect(page.getByRole('heading', { name: 'Sump pump' })).toBeVisible();
  await expect(page.getByText('10 years')).toBeVisible();
});
