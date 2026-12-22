import { expect, test } from '@playwright/test';
import { addApplication, logOut, openApplication, row, signUp } from '../helpers';

test('moves applications to another account with an export', async ({ page }) => {
  await signUp(page);
  await addApplication(page, { company: 'Acme', position: 'Developer', notes: 'Said "yes", then\nnothing; é' });
  await addApplication(page, { company: 'Globex', position: 'Designer' });

  await page.getByRole('link', { name: 'Settings' }).click();
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download (2)' }).click();
  const file = await (await downloading).path();
  await logOut(page);

  await signUp(page);
  await page.getByRole('link', { name: 'Settings' }).click();
  const choosing = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Choose a file…' }).click();
  await (await choosing).setFiles(file);
  const dialog = page.getByRole('dialog', { name: 'Import applications' });
  await expect(dialog).toContainText('2 applications to import.');
  await dialog.getByRole('button', { name: 'Import' }).click();
  await expect(dialog).toContainText('2 applications imported.');
  await dialog.getByRole('button', { name: 'Close' }).last().click();

  await page.getByRole('link', { name: 'Applications' }).click();
  await expect(row(page, 'Globex')).toContainText('Designer');
  await expect(await openApplication(page, 'Acme')).toContainText('Said "yes", then nothing; é');
});
