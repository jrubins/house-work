import { expect, test, unique } from './fixtures.ts';

test('schedules maintenance on a component and marks it done from the Now page', async ({
  page,
  house,
  capture,
}) => {
  const home = await house.home();
  const dryer = await house.component(home.id, { name: unique('Dryer') });
  const task = unique('Clean the dryer vent');

  await page.goto(`/homes/${home.id}/components/${dryer.id}`);
  await page.getByRole('button', { name: 'Add maintenance' }).click();
  await page.getByLabel('What needs doing').fill(task);
  await page.getByLabel('Every (months)').fill('12');
  await page.getByRole('button', { name: 'Add maintenance' }).click();
  await expect(page.getByText(task)).toBeVisible();
  await expect(page.getByText('Never done')).toBeVisible();

  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: /^Now/ }).click();
  const due = page.getByRole('region', { name: /Maintenance due/ });
  await expect(due.getByText(task)).toBeVisible();
  await capture('now-maintenance');

  await due.getByRole('button', { name: `Done: ${task}` }).click();
  await expect(page.getByText(task)).toHaveCount(0);

  // Back on the component, it's next due in a year.
  await page.goto(`/homes/${home.id}/components/${dryer.id}`);
  await expect(page.getByText(/^Due /)).toBeVisible();
});
