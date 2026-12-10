import { randomUUID } from 'node:crypto';
import { DevTokenResponseSchema } from '@app/shared';
import { API_URL } from '../playwright.config.ts';
import { expect, test, unique } from './fixtures.ts';

test('an owner invites someone, who joins with the access they were given', async ({
  page,
  house,
  browser,
  playwright,
  baseURL,
  capture,
}) => {
  const home = await house.home(unique('Linden Lane'));

  await page.goto(`/homes/${home.id}/household`);
  await page.getByLabel('Who it’s for (optional)').fill('Sam');
  await page.getByLabel('Access', { exact: true }).selectOption({ label: 'Can view' });
  await page.getByRole('button', { name: 'Create invite link' }).click();
  const link = await page.getByLabel('Invite link').inputValue();
  expect(link).toMatch(/\/invite\/[\w-]+$/);
  await capture('household-invite');

  // Sam signs in in their own browser and opens the link.
  const http = await playwright.request.newContext({ baseURL: API_URL });
  const res = await http.post('/auth/dev-token', { data: { userId: `e2e-${randomUUID()}` } });
  const sam = DevTokenResponseSchema.parse(await res.json());
  await http.dispose();
  const samContext = await browser.newContext();
  await samContext.addCookies([{ name: 'app_dev_session', value: sam.token, url: baseURL ?? '' }]);
  const samPage = await samContext.newPage();

  await samPage.goto(new URL(link).pathname);
  await expect(samPage.getByRole('heading', { name: `Join ${home.name}` })).toBeVisible();
  await expect(samPage.getByText('can view')).toBeVisible();
  await capture('invite');
  await samPage.getByLabel('Your name').fill('Sam');
  await samPage.getByRole('button', { name: `Join ${home.name}` }).click();

  // Sam is in, read-only.
  await expect(samPage.getByRole('heading', { level: 1, name: home.name })).toBeVisible();
  await expect(samPage.getByRole('link', { name: 'Log a job' })).toHaveCount(0);
  await samContext.close();

  // The owner sees Sam in the household.
  await page.reload();
  await expect(
    page.getByRole('region', { name: 'Members' }).getByText('Sam', { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Access for Sam' })).toHaveValue('viewer');
  await capture('household');
});

test('someone already in the home is sent to it from an invite link', async ({ page, api }) => {
  const res = await api.post('/homes', { data: { name: unique('Cabin'), displayName: 'Jo' } });
  const home = (await res.json()) as { id: number };
  const invite = await api.post(`/homes/${home.id}/invites`, { data: { role: 'editor' } });
  const { url } = (await invite.json()) as { url: string };
  const token = new URL(url).pathname.split('/').at(-1);

  // The fixture's user owns the home: opening the link offers the home, not a second join.
  await page.goto(`/invite/${token}`);
  await expect(page.getByRole('heading', { name: /You’re already in/ })).toBeVisible();
  await page.getByRole('link', { name: /^Open / }).click();
  await expect(page).toHaveURL(new RegExp(`/homes/${home.id}$`));
});
