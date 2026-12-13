import { expect, test } from '@playwright/test';

test('the X follow gate is required once, then never shown again', async ({ page, context }) => {
  // The click is the condition; the X page itself is not part of this test.
  await context.route('https://x.com/**', (route) => route.abort());

  await page.goto('/');
  await expect(page.getByTestId('drop-code')).toHaveText(/^[a-z0-9]{4}$/, {
    timeout: 45_000,
  });

  await page.getByRole('button', { name: 'Send files' }).click();
  const gate = page.getByRole('dialog', { name: /Follow to send your files/i });
  await expect(gate).toBeVisible();
  await expect(gate.getByRole('button', { name: /not now/i })).toHaveCount(0);

  await page.keyboard.press('Escape');
  await expect(gate).toBeVisible();

  const popupPromise = context.waitForEvent('page');
  await gate.getByRole('link', { name: /Follow @imgochi on X/i }).click();
  const popup = await popupPromise;
  await popup.close();
  await expect(gate).toBeHidden();

  await page.reload();
  await expect(page.getByTestId('drop-code')).toHaveText(/^[a-z0-9]{4}$/, {
    timeout: 45_000,
  });

  const chooserPromise = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Send files' }).click();
  const chooser = await chooserPromise;
  expect(chooser).toBeTruthy();
});
