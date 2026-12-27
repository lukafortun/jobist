import { expect, test } from '@playwright/test';
import { addApplication, lockAndUnlock, logIn, openApplication, row, signUp } from '../helpers';

test('adds, edits and deletes an application, still readable after a lock', async ({ page }) => {
  const account = await signUp(page);
  await addApplication(page, { company: 'Acme', position: 'Developer', notes: 'Ask for Ada' });

  await lockAndUnlock(page, account.password);
  await expect(row(page, 'Acme')).toContainText('Developer');

  const details = await openApplication(page, 'Acme');
  await expect(details).toContainText('Ask for Ada');
  await details.getByRole('button', { name: 'Edit' }).click();
  const form = page.getByRole('dialog', { name: 'Edit the application' });
  await form.getByLabel('Position').fill('Lead developer');
  await form.getByLabel('Status').selectOption('Interview');
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(row(page, 'Acme')).toContainText('Lead developer');

  // From the server, not from what the page had in memory.
  await page.reload();
  await expect(row(page, 'Acme')).toContainText('Lead developer');
  await expect(page.getByRole('button', { name: 'Status of Acme Interview' })).toBeVisible();

  await (await openApplication(page, 'Acme')).getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('button', { name: 'Delete permanently' }).click();
  await expect(row(page, 'Acme')).toBeHidden();
  await page.reload();
  await expect(page.getByText('Nothing here yet.')).toBeVisible();
});

test('does not overwrite a change made in another browser', async ({ page, browser }) => {
  const account = await signUp(page);
  await addApplication(page, { company: 'Acme', position: 'Developer' });
  const elsewhere = await (await browser.newContext()).newPage();
  await elsewhere.goto('/app');
  await logIn(elsewhere, account);
  await expect(row(elsewhere, 'Acme')).toBeVisible();

  const rename = async (from: typeof page, position: string) => {
    await (await openApplication(from, 'Acme')).getByRole('button', { name: 'Edit' }).click();
    const form = from.getByRole('dialog', { name: 'Edit the application' });
    await form.getByLabel('Position').fill(position);
    await form.getByRole('button', { name: 'Save' }).click();
    return form;
  };
  await expect(await rename(elsewhere, 'Architect')).toBeHidden();
  await expect((await rename(page, 'Manager')).getByRole('alert')).toContainText('changed elsewhere');

  await page.reload();
  await expect(row(page, 'Acme')).toContainText('Architect');
  await elsewhere.context().close();
});

test('warns about a posting already saved, even with a tracking link', async ({ page }) => {
  await signUp(page);
  await addApplication(page, { company: 'Acme', position: 'Developer', url: 'https://jobs.example.com/42' });

  await page.getByRole('button', { name: 'Add a posting' }).click();
  const form = page.getByRole('dialog', { name: 'Add a posting' });
  await form.getByLabel('Company').fill('Acme Corp');
  await form.getByLabel('Position').fill('Developer');
  await form.getByLabel('Posting URL').fill('https://jobs.example.com/42?utm_source=newsletter');
  await form.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(form).toContainText('This posting is already saved: Acme (Developer).');
  await form.getByRole('button', { name: 'Add anyway' }).click();
  await expect(row(page, 'Acme Corp')).toBeVisible();
});

test('never sends the password or an application in clear', async ({ page }) => {
  const sent: string[] = [];
  page.on('request', (request) => sent.push(`${request.url()} ${request.postData() ?? ''}`));

  const account = await signUp(page);
  await addApplication(page, { company: 'Umbrella', position: 'Astronaut', notes: 'Ask for Ada' });

  const everything = sent.join('\n');
  // What must be there, to be sure the requests were really recorded.
  expect(everything).toContain(account.email);
  expect(everything).toContain('ciphertext');
  for (const secret of [account.password, account.recoveryKey, 'Umbrella', 'Astronaut', 'Ask for Ada']) {
    expect(everything).not.toContain(secret);
  }
});
