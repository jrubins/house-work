import { expect, test, unique } from './fixtures.ts';

test('marks a component broken and works through things to check', async ({
  page,
  house,
  capture,
}) => {
  const home = await house.home();
  const name = unique('Hall bath exhaust fan');
  const fan = await house.component(home.id, { name, category: 'electrical' });

  await page.goto(`/homes/${home.id}/components/${fan.id}`);
  await page.getByRole('button', { name: 'Edit details' }).click();
  await page.getByLabel('Condition').selectOption('not_working');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Not working').first()).toBeVisible();

  const checks = page.getByRole('region', { name: 'To check' });
  await checks.getByLabel('Something to check').fill('Is the motor seized?');
  await checks.getByRole('button', { name: 'Add' }).click();
  await expect(checks.getByRole('list', { name: 'To check' })).toContainText(
    'Is the motor seized?',
  );
  await capture('component-checks');

  await page.goto(`/homes/${home.id}`);
  await expect(
    page.getByRole('region', { name: /Needs repair/ }).getByRole('link', { name }),
  ).toBeVisible();
  await page.getByText(/^Fill in later/).click();
  const todo = page.getByRole('region', { name: /Things to check/ });
  await expect(todo).toContainText('Is the motor seized?');
  await capture('todos-repair');

  await todo.getByRole('link', { name }).click();
  await page.getByLabel('What you found: Is the motor seized?').fill('Yes, seized');
  await page.getByRole('button', { name: 'Checked: Is the motor seized?' }).click();
  await expect(page.getByRole('list', { name: 'Checked' })).toContainText('Yes, seized');
});
