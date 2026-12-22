/** Steps shared by the tests, done like a user would: on the screen, by the names they read. */
import { randomUUID } from 'node:crypto';
import { expect, type Page } from '@playwright/test';
import { linkInMail } from './mailbox';

export interface Account {
  email: string;
  password: string;
  recoveryKey: string;
}

export const PASSWORD = 'Correct horse 42!';

const vaultTitle = (page: Page) => page.getByRole('heading', { name: 'My applications' });

/** Reads the recovery key shown, confirms it is saved, and goes on. */
export const saveRecoveryKey = async (page: Page) => {
  const key = await page.getByRole('figure').locator('pre').innerText();
  await page.getByLabel('I have saved my recovery key somewhere safe.').check();
  await page.getByRole('button', { name: 'Continue' }).click();
  return key;
};

export const newEmail = () => `${randomUUID()}@example.com`;

/** Fills the sign-up form and sends it. What shows next is the same whether or not the address has an account. */
export const submitSignUp = async (page: Page, email: string) => {
  await page.goto('/app');
  await page.getByRole('button', { name: 'Create an account' }).click();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByLabel('Confirm password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign up' }).click();
  await expect(page.getByRole('heading', { name: 'Check your inbox' })).toBeVisible();
};

/** Creates an account of its own for the test, confirms its address, and leaves its vault open. */
export const signUp = async (page: Page): Promise<Account> => {
  const email = newEmail();
  await submitSignUp(page, email);
  const recoveryKey = await saveRecoveryKey(page);
  await page.goto(await linkInMail(email, 'Confirm your Jobist account'));
  await expect(page.getByRole('heading', { name: 'Email confirmed' })).toBeVisible();
  await page.getByRole('button', { name: 'Log in' }).click();
  await logIn(page, { email, password: PASSWORD });
  return { email, password: PASSWORD, recoveryKey };
};

/** Fills the login form and sends it, without waiting for the answer. */
export const submitLogin = async (page: Page, email: string, password: string) => {
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
};

export const logIn = async (page: Page, { email, password }: Pick<Account, 'email' | 'password'>) => {
  await submitLogin(page, email, password);
  await expect(vaultTitle(page)).toBeVisible();
};

export const logOut = async (page: Page) => {
  await page.getByRole('button', { name: 'Log out' }).first().click();
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
};

export const lockAndUnlock = async (page: Page, password: string) => {
  await page.getByRole('button', { name: 'Lock', exact: true }).first().click();
  await expect(page.getByRole('heading', { name: 'Unlock' })).toBeVisible();
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Unlock' }).click();
  await expect(vaultTitle(page)).toBeVisible();
};

export const openSettings = async (page: Page) => {
  await page.getByRole('link', { name: 'Settings' }).click();
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
};

export const addApplication = async (page: Page, fields: { company: string; position: string; url?: string; notes?: string }) => {
  await page.getByRole('button', { name: 'Add a posting' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add a posting' });
  await dialog.getByLabel('Company').fill(fields.company);
  await dialog.getByLabel('Position').fill(fields.position);
  if (fields.url !== undefined) await dialog.getByLabel('Posting URL').fill(fields.url);
  if (fields.notes !== undefined) await dialog.getByLabel('Notes').fill(fields.notes);
  await dialog.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(row(page, fields.company)).toBeVisible();
};

/** The line of an application in the list. */
export const row = (page: Page, company: string) => page.getByRole('row').filter({ hasText: company });

/** Opens an application: its details, in a dialog. */
export const openApplication = async (page: Page, company: string) => {
  await page.getByRole('button', { name: `Details of ${company}` }).click();
  return page.getByRole('dialog', { name: company });
};
