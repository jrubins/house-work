import { expect, test, unique } from './fixtures.ts';

test('adds a nameplate photo to a component, clearing its to-do', async ({
  page,
  house,
  capture,
}) => {
  const home = await house.home();
  const name = unique('Water heater');
  const heater = await house.component(home.id, { name, catalogKey: 'water_heater' });

  await page.goto(`/homes/${home.id}`);
  await page.getByText(/^Fill in later/).click();
  const todo = page.getByRole('region', { name: /Nameplate photos to take/ });
  await expect(todo.getByRole('link', { name })).toBeVisible();

  await todo.getByRole('link', { name }).click();
  await page.getByRole('button', { name: 'Add photo' }).click();
  await page.getByLabel('Link').fill('https://drive.google.com/file/d/plate/view');
  await page.getByLabel('Caption').fill('Rating label');
  await page.getByRole('button', { name: 'Add photo' }).click();
  await expect(page.getByRole('link', { name: 'Rating label' })).toHaveAttribute(
    'href',
    'https://drive.google.com/file/d/plate/view',
  );
  await capture('component-photos');

  await page.goto(`/homes/${home.id}`);
  await expect(page.getByRole('link', { name })).toHaveCount(0);
  expect(heater.id).toBeGreaterThan(0);
});
