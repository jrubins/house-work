import { expect, test, unique } from './fixtures.ts';

test('notes a whole-house component room by room and shares a photo', async ({
  page,
  house,
  capture,
}) => {
  const home = await house.home();
  const bedroom = await house.room(home.id, unique('Bedroom'));
  const windowsName = unique('Windows');
  const windows = await house.component(home.id, { name: windowsName, category: 'roof_exterior' });
  const shadesName = unique('Shades');
  const shades = await house.component(home.id, {
    name: shadesName,
    category: 'finishes',
    roomId: bedroom.id,
  });

  await page.goto(`/homes/${home.id}/components/${windows.id}`);
  const byRoom = page.getByRole('region', { name: 'By room' });
  await byRoom.getByLabel('Room', { exact: true }).selectOption(bedroom.name);
  await byRoom.getByLabel('Note for the room').fill('2 double-hung, one painted shut');
  await byRoom.getByRole('button', { name: 'Save note' }).click();
  await expect(byRoom.getByText('2 double-hung, one painted shut')).toBeVisible();

  const photos = page.getByRole('region', { name: 'Photos' });
  await photos.getByRole('button', { name: 'Add photo' }).click();
  await photos.getByLabel('Link').fill('https://photos.example.com/bedroom-window.jpg');
  await photos.getByLabel('Caption').fill('Bedroom window');
  await photos.getByLabel('Room it shows').selectOption(bedroom.name);
  await photos.getByRole('checkbox', { name: shadesName }).check();
  await photos.getByRole('button', { name: 'Add photo' }).click();
  await expect(photos.getByText(`Also shows ${shadesName}`)).toBeVisible();
  await capture('room-notes-component');

  // The bedroom card shows the note and the photo; the shades show the photo too.
  await page.goto(`/homes/${home.id}/rooms`);
  const card = page.getByRole('article').filter({ hasText: bedroom.name });
  await expect(card.getByText('2 double-hung, one painted shut')).toBeVisible();
  await expect(card.getByRole('link', { name: 'Bedroom window' })).toBeVisible();
  await capture('room-notes-rooms');

  await page.goto(`/homes/${home.id}/components/${shades.id}`);
  await expect(page.getByText(`Also shows ${windowsName}`)).toBeVisible();
});
