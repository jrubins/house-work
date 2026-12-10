import { expect, test, unique } from './fixtures.ts';

test('shows the things in each room and how worn they are', async ({ page, house, capture }) => {
  const home = await house.home();
  const kitchen = await house.room(home.id, unique('Kitchen'), 'Main floor');
  const basement = await house.room(home.id, unique('Basement'), 'Basement');
  const bedroom = await house.room(home.id, unique('Bedroom'), 'Upstairs');
  const heater = unique('Water heater');
  const fridge = unique('Fridge');
  await house.component(home.id, {
    name: heater,
    roomId: basement.id,
    make: 'Rheem',
    model: 'XE50',
    installedOn: '2012-03-01',
    expectedLifeYears: 12,
  });
  await house.component(home.id, { name: fridge, roomId: kitchen.id, category: 'appliances' });

  await page.goto(`/homes/${home.id}/house`);
  await expect(page.getByRole('heading', { level: 1, name: 'The house' })).toBeVisible();
  await expect(page.getByText('2 things tracked · 1 wearing out')).toBeVisible();
  const rooms = page.getByRole('navigation', { name: 'Rooms' });
  // Grouped by floor, bottom floor first.
  await expect(rooms.getByRole('group')).toHaveText([
    new RegExp(`^Basement${basement.name}`),
    new RegExp(`^Main floor${kitchen.name}`),
    new RegExp(`^Upstairs${bedroom.name}`),
  ]);
  await expect(rooms.getByRole('link', { name: /needs attention/ })).toContainText(basement.name);
  await expect(page.getByRole('link', { name: new RegExp(heater) })).toContainText('Wearing out');
  await capture('house');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(rooms.getByRole('group', { name: 'Upstairs' })).toBeVisible();
  // The room chips scroll sideways on their own; the page itself doesn't get wider.
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await capture('house-phone');
  await page.setViewportSize({ width: 1280, height: 720 });

  await rooms.getByRole('link', { name: new RegExp(kitchen.name) }).click();
  await expect(page.getByRole('heading', { level: 2, name: kitchen.name })).toBeVisible();
  await expect(page.getByRole('link', { name: new RegExp(fridge) })).toContainText('No model no.');
  // The room is in the URL, so it survives a reload.
  await page.reload();
  await expect(page.getByRole('heading', { level: 2, name: kitchen.name })).toBeVisible();
});

test('adds a thing to track from the House page', async ({ page, house }) => {
  const home = await house.home();
  const name = unique('Sump pump');

  await page.goto(`/homes/${home.id}`);
  await page
    .getByRole('navigation', { name: 'Quick actions' })
    .getByRole('link', { name: /Add a thing to track/ })
    .click();
  await expect(page.getByRole('heading', { name: 'Add a thing to track' })).toBeVisible();
  await page.getByLabel('Name', { exact: true }).fill(name);
  await page.getByRole('button', { name: 'Add component' }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
});
