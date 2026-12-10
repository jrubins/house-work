import { expect, test, unique } from './fixtures.ts';

test('logs a job and shows it in History and the component’s history', async ({
  page,
  house,
  capture,
}) => {
  const home = await house.home();
  const basement = await house.room(home.id, 'Basement');
  const vendor = await house.vendor(home.id, unique('Brightline Plumbing'));
  const heater = await house.component(home.id, { name: 'Water heater', roomId: basement.id });
  const title = unique('Water heater replaced');

  await page.goto(`/homes/${home.id}`);
  await page.getByRole('link', { name: 'Log a job' }).first().click();
  await expect(page.getByRole('heading', { level: 1, name: 'Log a job' })).toBeVisible();

  await page.getByLabel('Title', { exact: true }).fill(title);
  await page.getByLabel('Date', { exact: true }).fill('2026-10-02');
  await page.getByLabel('Category').selectOption({ label: 'Plumbing' });
  await page.getByLabel('Room', { exact: true }).selectOption({ label: 'Basement' });
  await page.getByLabel('Vendor', { exact: true }).selectOption({ label: vendor.name });
  await page.getByLabel('Total cost').fill('2,350.00');
  await page.getByLabel('Invoice number').fill('BP-4520');
  await page.getByLabel('Warranty').fill('6-year tank');
  await page.getByRole('button', { name: 'Add line item' }).click();
  await page.getByLabel('Line 1 description').fill('Rheem 50 gal gas water heater');
  await page.getByLabel('Amount', { exact: true }).fill('1,650');
  await page.getByRole('button', { name: 'Add a component' }).click();
  await page
    .getByLabel('Component 1', { exact: true })
    .selectOption({ label: 'Water heater (Basement)' });
  await capture('log-work');
  await page.getByRole('button', { name: 'Save to history' }).click();

  // The project page.
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
  await expect(page.getByText('$2,350', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Invoice BP-4520' })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Rheem 50 gal gas water heater' })).toBeVisible();
  await capture('project');

  // History.
  await page.getByRole('link', { name: 'History', exact: true }).first().click();
  await expect(page.getByRole('button', { name: new RegExp(title) })).toBeVisible();
  await capture('history');

  // The component's history, with its install date moved to the replacement.
  await page.goto(`/homes/${home.id}/components/${heater.id}`);
  await expect(page.getByRole('link', { name: `Replaced: ${title}` })).toBeVisible();
  await expect(page.getByText('Oct 2, 2026')).toHaveCount(2);
  await capture('component');
});

test('adds a vendor without leaving the form', async ({ page, house }) => {
  const home = await house.home();
  const vendorName = unique('Volt Brothers');

  await page.goto(`/homes/${home.id}/projects/new`);
  await page.getByLabel('Title', { exact: true }).fill(unique('Exhaust fan'));
  await page.getByRole('button', { name: 'New vendor' }).click();
  await page.getByLabel('New vendor name').fill(vendorName);
  await page.getByRole('button', { name: 'Add', exact: true }).click();

  await expect(page.getByLabel('Vendor', { exact: true })).toHaveValue(/\d+/);
  await page.getByRole('button', { name: 'Save to history' }).click();
  await expect(page.getByText(vendorName)).toBeVisible();
});

test('edits and deletes a project', async ({ page, house }) => {
  const home = await house.home();
  const project = await house.project(home.id, { title: unique('Repaint') });
  const renamed = unique('Primary bedroom repaint');

  await page.goto(`/homes/${home.id}/projects/${project.id}`);
  await page.getByRole('link', { name: 'Edit' }).click();
  await page.getByLabel('Title', { exact: true }).fill(renamed);
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('heading', { level: 1, name: renamed })).toBeVisible();

  page.once('dialog', (dialog) => void dialog.accept());
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'History' })).toBeVisible();
  await expect(page.getByText(renamed)).toHaveCount(0);
});

test('records an approximate date and the invoice date', async ({ page, house }) => {
  const home = await house.home();
  const title = unique('Fridge moved to the garage');

  await page.goto(`/homes/${home.id}/projects/new`);
  await page.getByLabel('Title', { exact: true }).fill(title);
  await page.getByLabel('Date', { exact: true }).fill('2024-06-01');
  await page.getByRole('checkbox', { name: 'Approximate (a best guess)' }).check();
  await page.getByLabel('Invoice date').fill('2024-05-20');
  await page.getByRole('button', { name: 'Save to history' }).click();

  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
  await expect(page.getByText('About Jun 2024').first()).toBeVisible();
  await expect(page.getByText('Invoiced May 20, 2024')).toBeVisible();
});
