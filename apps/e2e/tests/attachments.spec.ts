import { expect, test, unique } from './fixtures.ts';

test('attaches several files to a job, and an attached invoice counts as on file', async ({
  page,
  house,
  capture,
}) => {
  const home = await house.home();
  const title = unique('Heat pump');
  const job = await house.project(home.id, { title, category: 'hvac' });
  const drive = (id: string) => `https://drive.google.com/file/d/${id}/view`;

  await page.goto(`/homes/${home.id}/projects/${job.id}`);
  await expect(page.getByText('No invoice on file yet.')).toBeVisible();

  const attach = async (kind: string, name: string, url: string) => {
    await page.getByRole('button', { name: 'Attach a file' }).click();
    await page.getByLabel('Kind').selectOption(kind);
    await page.getByLabel('Name', { exact: true }).fill(name);
    await page.getByLabel('Link').fill(url);
    await page.getByRole('button', { name: 'Attach', exact: true }).click();
    await expect(page.getByRole('link', { name })).toBeVisible();
  };
  await attach('quote', 'Signed quote', drive('q1'));
  await attach('invoice', 'Final invoice', drive('i1'));
  await attach('photo', 'Data plate', drive('p1'));

  await expect(page.getByText('Invoice attached below')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Final invoice' })).toHaveAttribute(
    'href',
    drive('i1'),
  );
  await capture('project-attachments');

  page.once('dialog', (dialog) => void dialog.accept());
  await page.getByRole('button', { name: 'Remove Data plate' }).click();
  await expect(page.getByRole('link', { name: 'Data plate' })).toHaveCount(0);

  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: /^Now/ }).click();
  await expect(page.getByText(title)).toHaveCount(0);
});
