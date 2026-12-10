import { expect, test, unique } from './fixtures.ts';

test('builds a panel’s breaker directory and tests a breaker', async ({
  page,
  api,
  house,
  capture,
}) => {
  const home = await house.home();
  const panelName = unique('Main panel');
  const panel = await house.component(home.id, {
    name: panelName,
    category: 'electrical',
    catalogKey: 'electrical_panel',
  });
  const garage = await house.room(home.id, unique('Garage'));
  const freezer = await house.component(home.id, {
    name: unique('Chest freezer'),
    category: 'appliances',
    roomId: garage.id,
  });
  // Copied from the panel door earlier: not tested yet.
  await api.post(`/homes/${home.id}/components/${panel.id}/circuits`, {
    data: {
      circuits: [
        { slot: 1, poles: 2, amps: 30, label: 'Dryer' },
        { slot: 2, amps: 20, label: 'Kitchen counter', breakerType: 'gfci' },
      ],
    },
  });

  await page.goto(`/homes/${home.id}`);
  await page.getByText(/^Fill in later/).click();
  const todo = page.getByRole('region', { name: /Breaker directories/ });
  await expect(todo.getByText('2 of 2 breakers not tested')).toBeVisible();
  await todo.getByRole('link', { name: panelName }).click();

  const directory = page.getByRole('region', { name: 'Circuit directory' });
  await expect(directory.getByText('30 A · 240 V')).toBeVisible();

  await directory.getByRole('button', { name: 'Add breaker' }).click();
  await directory.getByLabel('Slot', { exact: true }).fill('6');
  await directory.getByLabel('Label', { exact: true }).fill('Garage outlets');
  await directory.getByLabel('Amps', { exact: true }).fill('20');
  await directory.getByRole('checkbox', { name: garage.name }).check();
  await directory.getByRole('checkbox', { name: freezer.name }).check();
  await directory.getByRole('button', { name: 'Add breaker' }).click();
  await expect(directory.getByText('Garage outlets')).toBeVisible();
  await expect(directory.getByText('4 · empty')).toBeVisible();

  await directory.getByRole('button', { name: 'Mark tested: breaker 6' }).click();
  await expect(directory.getByText('2 breakers not tested yet', { exact: false })).toBeVisible();
  await capture('panel-directory');

  // The freezer shows the breaker that powers it, and so does the garage.
  await directory.getByRole('link', { name: freezer.name }).click();
  await expect(page.getByText(/Breaker 6 in/)).toBeVisible();
  await expect(page.getByRole('link', { name: panelName })).toBeVisible();

  await page.goto(`/homes/${home.id}/rooms`);
  await expect(page.getByRole('link', { name: `${panelName} 6` })).toBeVisible();
});
