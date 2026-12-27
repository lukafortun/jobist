import { expect, test } from '@playwright/test';
import { addApplication, logIn, logOut, newEmail, openSettings, row, saveRecoveryKey, signUp, submitLogin, submitSignUp, PASSWORD } from '../helpers';
import { linkInMail } from '../mailbox';

test('signs up, logs out and logs back in', async ({ page }) => {
  const account = await signUp(page);
  await logOut(page);

  await submitLogin(page, account.email, 'Not the password 1!');
  await expect(page.getByRole('alert')).toHaveText('Incorrect email or password.');

  await logIn(page, account);
});

test('refuses to log in before the address is confirmed', async ({ page }) => {
  const email = newEmail();
  await submitSignUp(page, email);
  await saveRecoveryKey(page);
  await submitLogin(page, email, PASSWORD);
  await expect(page.getByRole('alert')).toHaveText('Incorrect email or password.');
});

test('tells the owner of an address, and nobody else, that it already has an account', async ({ page }) => {
  const account = await signUp(page);
  await logOut(page);

  // Same screen as for a new address.
  await submitSignUp(page, account.email);
  await linkInMail(account.email, 'Sign-up attempt on your Jobist account');

  await page.goto('/app');
  await logIn(page, account);
});

test('gets the data back with the recovery key after forgetting the password', async ({ page }) => {
  const account = await signUp(page);
  await addApplication(page, { company: 'Acme', position: 'Developer' });
  await logOut(page);

  await page.getByRole('button', { name: 'Forgot your password?' }).click();
  await page.getByLabel('Email').fill(account.email);
  await page.getByRole('button', { name: 'Send the email' }).click();
  await expect(page.getByRole('heading', { name: 'Check your inbox' })).toBeVisible();
  await page.goto(await linkInMail(account.email, 'Choose a new Jobist password'));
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

test('changes the password, which logs out the other browsers', async ({ page, browser }) => {
  const account = await signUp(page);
  await addApplication(page, { company: 'Acme', position: 'Developer' });
  const elsewhere = await (await browser.newContext()).newPage();
  await elsewhere.goto('/app');
  await logIn(elsewhere, account);

  const password = 'A brand new one 7?';
  await openSettings(page);
  await page.getByRole('button', { name: 'Change…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Change your password' });
  await dialog.getByLabel('Current password').fill(account.password);
  await dialog.getByLabel('New password', { exact: true }).fill(password);
  await dialog.getByLabel('Confirm password').fill(password);
  await dialog.getByRole('button', { name: 'Change the password' }).click();
  await expect(page.getByText('Password changed.')).toBeVisible();

  await elsewhere.goto('/app');
  await submitLogin(elsewhere, account.email, account.password);
  await expect(elsewhere.getByRole('alert')).toHaveText('Incorrect email or password.');
  await logIn(elsewhere, { email: account.email, password });
  await expect(row(elsewhere, 'Acme')).toBeVisible();
  await elsewhere.context().close();
});

test('deletes the account, with the password only', async ({ page }) => {
  const account = await signUp(page);
  await openSettings(page);
  await page.getByRole('button', { name: 'Delete…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete your account?' });
  await dialog.getByLabel('Password', { exact: true }).fill('Not the password 1!');
  await dialog.getByRole('button', { name: 'Delete for good' }).click();
  await expect(dialog.getByRole('alert')).toHaveText('Incorrect password.');

  await dialog.getByLabel('Password', { exact: true }).fill(account.password);
  await dialog.getByRole('button', { name: 'Delete for good' }).click();
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
  await submitLogin(page, account.email, account.password);
  await expect(page.getByRole('alert')).toHaveText('Incorrect email or password.');
});
