import { expect, test } from '@playwright/test';
import { addApplication, logIn, logOut, row, saveRecoveryKey, signUp, submitLogin } from '../helpers';

test('signs up, logs out and logs back in', async ({ page }) => {
  const account = await signUp(page);
  await logOut(page);

  await submitLogin(page, account.email, 'Not the password 1!');
  await expect(page.getByRole('alert')).toHaveText('Incorrect email or password.');

  await logIn(page, account);
});

test('gets the data back with the recovery key after forgetting the password', async ({ page }) => {
  const account = await signUp(page);
  await addApplication(page, { company: 'Acme', position: 'Developer' });
  await logOut(page);

  await page.getByRole('button', { name: 'Forgot your password?' }).click();
  await page.getByLabel('Email').fill(account.email);
  await page.getByRole('button', { name: 'Send the email' }).click();
  // This server sends none: straight to where its link would lead.
  await expect(page.getByRole('heading', { name: 'Choose a new password' })).toBeVisible();
  await expect(page.getByLabel('Email')).toHaveValue(account.email);
  const password = 'A brand new one 7?';
  await page.getByLabel('Recovery key').fill(account.recoveryKey);
  await page.getByLabel('New password', { exact: true }).fill(password);
  await page.getByLabel('Confirm password').fill(password);
  await page.getByRole('button', { name: 'Change the password' }).click();
  await expect(page.getByRole('heading', { name: 'Password changed' })).toBeVisible();
  expect(await saveRecoveryKey(page)).not.toBe(account.recoveryKey);

  await submitLogin(page, account.email, account.password);
  await expect(page.getByRole('alert')).toHaveText('Incorrect email or password.');

  await logIn(page, { email: account.email, password });
  await expect(row(page, 'Acme')).toBeVisible();
});
