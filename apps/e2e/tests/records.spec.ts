import { expect, test, unique } from './fixtures.ts';

test('adds and renames rooms', async ({ page, house, capture }) => {
  const home = await house.home();
  const kitchen = await house.room(home.id, unique('Kitchen'));
  await house.project(home.id, { roomId: kitchen.id, category: 'finishes', costCents: '11,600' });
  await house.component(home.id, { name: 'Dishwasher', roomId: kitchen.id });
  const name = unique('Hall bathroom');

  await page.goto(`/homes/${home.id}/rooms`);
  await expect(page.getByRole('link', { name: kitchen.name })).toBeVisible();
  await expect(page.getByText('$11,600')).toBeVisible();

  await page.getByRole('button', { name: 'Add a room' }).click();
  await page.getByLabel('Room name').fill(name);
  await page.getByLabel('Floor or area (optional)').fill('Upstairs');
  await page.getByRole('button', { name: 'Add room' }).click();
  await expect(page.getByRole('link', { name })).toBeVisible();
  await capture('rooms');
});

test('adds a component and edits its details', async ({ page, house, capture }) => {
  const home = await house.home();
  await house.room(home.id, 'Basement');
  const name = unique('Water heater');

  await page.goto(`/homes/${home.id}/components`);
  await page.getByRole('button', { name: 'Add a component' }).click();
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('Category').selectOption({ label: 'Plumbing' });
  await page.getByLabel('Room', { exact: true }).selectOption({ label: 'Basement' });
  await page.getByLabel('Where in the room').fill('Utility closet');
  await page.getByLabel('Make').fill('Rheem');
  await page.getByLabel('Installed on').fill('2015-03-12');
  await page.getByLabel('Expected life (years)').fill('12');
  await page.getByRole('button', { name: 'Add component' }).click();

  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  await expect(page.getByText('Rheem')).toBeVisible();
  await expect(page.getByText('Utility closet')).toBeVisible();
  await expect(page.getByRole('meter', { name: `${name} age` })).toBeVisible();
  await capture('component-new');

  await page.getByRole('button', { name: 'Edit details' }).click();
  await page.getByLabel('Model').fill('Performance 50');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Performance 50')).toBeVisible();

  await page.getByText('More', { exact: true }).click();
  await page
    .getByRole('navigation', { name: 'More pages' })
    .getByRole('link', { name: 'Components' })
    .click();
  await expect(page.getByRole('link', { name })).toBeVisible();
  await capture('components');
});

test('adds a vendor with contact details', async ({ page, house, capture }) => {
  const home = await house.home();
  const name = unique('Brightline Plumbing');

  await page.goto(`/homes/${home.id}/vendors`);
  await page.getByRole('button', { name: 'Add a vendor' }).click();
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('Phone').fill('(555) 014-2290');
  await page.getByLabel('Email').fill('not-an-email');
  await page.getByRole('button', { name: 'Add vendor' }).click();
  await expect(page.getByText('Enter a valid email address')).toBeVisible();

  await page.getByLabel('Email').fill('office@brightline.example');
  await page.getByRole('button', { name: 'Add vendor' }).click();
  await expect(page.getByRole('heading', { name })).toBeVisible();
  await expect(page.getByRole('link', { name: '(555) 014-2290' })).toBeVisible();
  await capture('vendors');
});
