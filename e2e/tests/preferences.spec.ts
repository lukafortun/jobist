import { expect, test } from '@playwright/test';
import { newEmail, openSettings, PASSWORD, signUp } from '../helpers';
import { linkInMail } from '../mailbox';

test.describe('in a French browser', () => {
  test.use({ locale: 'fr-FR' });

  test('shows the site and sends the emails in French', async ({ page }) => {
    const email = newEmail();
    await page.goto('/app');
    await page.getByRole('button', { name: 'Créer un compte' }).click();
    await page.getByLabel('E-mail').fill(email);
    await page.getByLabel('Mot de passe', { exact: true }).fill(PASSWORD);
    await page.getByLabel('Confirmer le mot de passe').fill(PASSWORD);
    await page.getByRole('button', { name: 'S’inscrire' }).click();
    await page.goto(await linkInMail(email, 'Confirmez votre compte Jobist'));
    await expect(page.getByRole('button', { name: 'Se connecter' })).toBeVisible();
  });
});

test('keeps the theme picked, on every page', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await signUp(page);
  const html = page.locator('html');
  const light = 'rgb(244, 240, 234)';
  await expect(html).toHaveCSS('background-color', light);

  await openSettings(page);
  await page.getByRole('button', { name: 'Theme System' }).click();
  await page.getByRole('option', { name: 'Dark' }).click();
  await expect(html).not.toHaveCSS('background-color', light);

  await page.goto('/');
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await expect(html).not.toHaveCSS('background-color', light);
});
