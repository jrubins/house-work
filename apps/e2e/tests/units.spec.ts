import { expect, test, unique } from './fixtures.ts';

test('replacing a unit archives the old one with its history', async ({ page, house, capture }) => {
  const home = await house.home();
  const furnace = await house.component(home.id, {
    name: unique('Furnace'),
    category: 'hvac',
    make: 'Lennox',
    model: 'ML180',
    installedOn: '2009-04-01',
  });
  const tuneUp = unique('Fall tune-up');
  await house.project(home.id, {
    title: tuneUp,
    category: 'hvac',
    completedOn: '2025-10-14',
    components: [{ componentId: furnace.id, action: 'serviced' }],
  });

  await page.goto(`/homes/${home.id}/components/${furnace.id}`);
  await page.getByRole('button', { name: 'Replace unit' }).click();
  await page.getByLabel('Replaced on').fill('2025-12-04');
  await page.getByLabel('New make').fill('Goodman');
  await page.getByLabel('New model').fill('GR9S80');
  await page.getByRole('button', { name: 'Save new unit' }).click();

  await expect(page.getByRole('button', { name: 'Replace unit' })).toBeVisible();
  await expect(page.getByText('GR9S80')).toBeVisible();
  await expect(page.getByText('Lennox ML180', { exact: true })).toBeVisible();
  await expect(page.getByText('Apr 1, 2009 – Dec 4, 2025')).toBeVisible();
  await expect(page.getByText('On the previous unit: Lennox ML180')).toBeVisible();
  await capture('component-previous-units');
});
