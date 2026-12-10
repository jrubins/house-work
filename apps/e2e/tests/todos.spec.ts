import { expect, test, unique } from './fixtures.ts';

test('fills in model numbers, invoices and totals from the Now page', async ({
  page,
  house,
  api,
  capture,
}) => {
  const home = await house.home();
  const heater = await house.component(home.id, { name: unique('Water heater'), make: 'Rheem' });
  // Its nameplate photo is already on file (nameplate photos have their own test).
  const photo = await api.post(`/homes/${home.id}/components/${heater.id}/photos`, {
    data: { photos: [{ kind: 'nameplate', url: 'https://drive.google.com/file/d/np/view' }] },
  });
  expect(photo.ok()).toBe(true);
  const faucet = await house.project(home.id, { title: unique('Kitchen faucet') });
  const cash = await house.project(home.id, { title: unique('Gutter cleaning') });
  const furnace = await house.project(home.id, {
    title: unique('Furnace tune-up'),
    noInvoice: true,
    costCents: '200.00',
    lineItems: [{ description: 'Tune-up', amountCents: '180.00' }],
  });

  // Gaps in the records wait, folded away, under Fill in later: 2 invoices, 1 model number,
  // 1 total. Nothing needs the user now.
  await page.goto(`/homes/${home.id}`);
  await expect(page.getByRole('heading', { level: 2, name: 'Needs you' })).toBeVisible();
  await expect(page.getByText('Nothing needs you right now')).toBeVisible();
  await page.getByText('Fill in later · 4').click();
  await capture('now-fill-in-later');

  // A model number.
  await page.getByLabel(`Model number for ${heater.name}`).fill('XE50T10H45U0');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByLabel(`Model number for ${heater.name}`)).toHaveCount(0);

  // An invoice link, and a job with no invoice.
  await page
    .getByLabel(`Invoice link for ${faucet.title}`)
    .fill('https://drive.google.com/file/d/1AbCdEfGh/view');
  await page
    .getByRole('listitem')
    .filter({ has: page.getByLabel(`Invoice link for ${faucet.title}`) })
    .getByRole('button', { name: 'Save link' })
    .click();
  await expect(page.getByLabel(`Invoice link for ${faucet.title}`)).toHaveCount(0);
  await page.getByRole('button', { name: `No invoice for ${cash.title}` }).click();
  await expect(page.getByLabel(`Invoice link for ${cash.title}`)).toHaveCount(0);

  // A total that doesn't add up: fixed by editing the project.
  await page.getByRole('link', { name: `Fix ${furnace.title}` }).click();
  await page.getByLabel('Total cost').fill('180.00');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('heading', { level: 1, name: furnace.title })).toBeVisible();

  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Now' }).click();
  await expect(page.getByText('Nothing needs you right now')).toBeVisible();
  await expect(page.getByText(/Fill in later/)).toHaveCount(0);

  // The faucet job now opens its invoice from the project page.
  await page.goto(`/homes/${home.id}/projects/${faucet.id}`);
  await expect(page.getByRole('link', { name: 'Open the invoice' })).toHaveAttribute(
    'href',
    'https://drive.google.com/file/d/1AbCdEfGh/view',
  );
});

test('logs line item kinds and warns when they miss the total', async ({
  page,
  house,
  capture,
}) => {
  const home = await house.home();
  const title = unique('Dryer vent cleaning');

  await page.goto(`/homes/${home.id}/projects/new`);
  await page.getByLabel('Title', { exact: true }).fill(title);
  await page.getByLabel('Total cost').fill('150.00');
  await page.getByRole('checkbox', { name: /No invoice/ }).check();
  await page.getByRole('button', { name: 'Add line item' }).click();
  await page.getByLabel('Line 1 description').fill('Vent cleaning');
  await page.getByLabel('Amount', { exact: true }).fill('160.00');
  await page.getByRole('button', { name: 'Add line item' }).click();
  await page.getByLabel('Kind').nth(1).selectOption({ label: 'Discount' });
  await page.getByLabel('Line 2 description').fill('Returning customer');
  await page.getByLabel('Amount', { exact: true }).nth(1).fill('20.00');
  await expect(page.getByText(/Line items add up to \$140/)).toBeVisible();
  await page.getByRole('button', { name: 'Save to history' }).click();

  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
  await expect(page.getByText('No invoice for this job')).toBeVisible();
  await expect(page.getByRole('cell', { name: /Returning customer/ })).toContainText('Discount');
  await expect(page.getByRole('note')).toHaveText(
    'The line items add up to $140.00, but the total is $150.00.',
  );
  await capture('project-warning');
});
