import { expect, test, unique } from './fixtures.ts';

test('the Now page offers quick actions and shows what is owed', async ({
  page,
  house,
  capture,
}) => {
  const home = await house.home();
  const job = await house.project(home.id, {
    title: unique('Deck rebuilt'),
    costCents: '1,200.00',
    amountPaidCents: '400.00',
  });

  await page.goto(`/homes/${home.id}`);
  await expect(
    page.getByRole('heading', { level: 1, name: 'What would you like to do?' }),
  ).toBeVisible();
  const main = page.getByRole('navigation', { name: 'Main' });
  await expect(main.getByRole('link', { name: /Now.*1 need you/ })).toBeVisible();
  await expect(
    page
      .getByRole('region', { name: /Balances/ })
      .getByRole('link', { name: job.title, exact: true }),
  ).toBeVisible();
  await capture('now');

  // Recording a payment starts from what's owed in History.
  const actions = page.getByRole('navigation', { name: 'Quick actions' });
  await actions.getByRole('link', { name: /Record a payment.*\$800 owed on 1 job/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'History' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Owed', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('button', { name: new RegExp(job.title) })).toContainText(
    '$800 owed',
  );
});

test('shows the Claude connection steps', async ({ page, house }) => {
  const home = await house.home();
  await page.goto(`/homes/${home.id}`);
  await page.getByText('How to connect').click();
  await expect(page.getByText(/\/mcp$/)).toBeVisible();
});

test('on a phone the tabs sit along the bottom', async ({ page, house, capture }) => {
  const home = await house.home();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/homes/${home.id}`);
  const tabs = page.getByRole('navigation', { name: 'Tabs' });
  await expect(tabs.getByRole('link', { name: 'Now' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeHidden();
  await capture('now-phone');
  await tabs.getByRole('link', { name: 'History' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'History' })).toBeVisible();
  await capture('history-phone');
});
