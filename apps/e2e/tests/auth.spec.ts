import { randomUUID } from 'node:crypto';
import { DevTokenResponseSchema } from '@app/shared';
import { API_URL } from '../playwright.config.ts';
import { expect, test, unique } from './fixtures.ts';

test.describe('signed out', () => {
  test.use({ signedIn: false });

  test('shows the sign-in screen, then the app after signing in', async ({ page, capture }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
    await capture('sign-in');

    await page.getByLabel('User ID').fill(`e2e-signin-${randomUUID()}`);
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page.getByRole('heading', { name: 'Set up your home' })).toBeVisible();

    // The session is an HttpOnly cookie on the web app's origin, so it survives a reload.
    const cookies = await page.context().cookies();
    expect(cookies.find((cookie) => cookie.name === 'app_dev_session')?.httpOnly).toBe(true);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Set up your home' })).toBeVisible();
  });
});

test('signs out', async ({ page, user, house }) => {
  await house.home();
  await page.goto('/');
  await page.getByText('More', { exact: true }).click();
  await expect(page.getByText(user.userId)).toBeVisible();

  await page.getByRole('button', { name: 'Sign out' }).click();

  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  // Signed out for good: a reload doesn't bring the session back.
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
});

test("doesn't show other users' homes", async ({ page, api, house, playwright }) => {
  // Another user's home, created through the API as that user.
  const other = await playwright.request.newContext({ baseURL: API_URL });
  const signIn = await other.post('/auth/dev-token', {
    data: { userId: `e2e-other-${randomUUID()}` },
  });
  const { token } = DevTokenResponseSchema.parse(await signIn.json());
  const foreignName = unique('Foreign');
  const foreign = await other.post('/homes', {
    data: { name: foreignName, displayName: 'Them' },
    headers: { Authorization: `Bearer ${token}` },
  });
  const { id: foreignId } = (await foreign.json()) as { id: number };
  await other.dispose();
  const mine = await house.home();

  // Our own home opens, and theirs isn't offered.
  await page.goto('/');
  const banner = page.getByRole('banner');
  await expect(banner.getByText(mine.name)).toBeVisible();
  await banner.getByText(mine.name).click();
  await expect(page.getByRole('link', { name: 'Add a home' })).toBeVisible();
  await expect(page.getByText(foreignName)).toHaveCount(0);
  // Asking the API for it directly is a 404: it doesn't exist for us.
  expect((await api.get(`/homes/${foreignId}`)).status()).toBe(404);
});
