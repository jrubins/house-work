import { expect, test, unique } from './fixtures.ts';

test('records warranties and payment, and shows a balance still owed', async ({
  page,
  house,
  capture,
}) => {
  const home = await house.home();
  const furnace = await house.component(home.id, { name: unique('Furnace') });
  const title = unique('Furnace and AC');

  await page.goto(`/homes/${home.id}/projects/new`);
  await page.getByLabel('Title', { exact: true }).fill(title);
  await page.getByLabel('Total cost').fill('9,000.00');
  await page.getByLabel('Amount paid').fill('6,000.00');
  await page.getByLabel('Paid by').selectOption({ label: 'Check' });
  await page.getByRole('checkbox', { name: /No invoice/ }).check();

  await page.getByRole('button', { name: 'Add a warranty' }).click();
  await page.getByLabel('Warranty 1', { exact: true }).selectOption({ label: 'Labor' });
  await page.getByLabel('Ends').fill('2027-12-01');
  await page.getByRole('button', { name: 'Add a warranty' }).click();
  await page.getByLabel('Warranty 2', { exact: true }).selectOption({ label: 'Parts' });
  await page.getByLabel('Ends').nth(1).fill('2035-12-01');
  await page.getByLabel('Covers').nth(1).selectOption({ label: furnace.name });
  await page.getByRole('button', { name: 'Save to history' }).click();

  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
  await expect(page.getByText('Paid $6,000 by check · $3,000 still owed')).toBeVisible();
  const warranties = page.getByRole('region', { name: 'Warranties' });
  await expect(warranties.getByText('Labor')).toBeVisible();
  await expect(warranties.getByText(`Parts · ${furnace.name}`)).toBeVisible();
  await capture('project-warranties');

  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: /^Now/ }).click();
  await expect(page.getByText('$3,000 of $9,000 owed')).toBeVisible();
});

test('keeps the people at a vendor', async ({ page, house }) => {
  const home = await house.home();
  const vendor = await house.vendor(home.id, unique('Etruscan Plumbing'));

  await page.goto(`/homes/${home.id}/vendors`);
  await page.getByRole('button', { name: `Edit ${vendor.name}` }).click();
  await page.getByRole('button', { name: 'Add a person' }).click();
  await page.getByLabel('Person 1', { exact: true }).fill('Mario');
  await page.getByLabel('Role').fill('Sales');
  await page.getByRole('button', { name: 'Save' }).click();

  const people = page.getByRole('list', { name: 'People' });
  await expect(people.getByText('Mario')).toBeVisible();
  await expect(people.getByText('Sales')).toBeVisible();
});
