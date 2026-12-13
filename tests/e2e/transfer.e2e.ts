import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const CONTENT = 'hello from the airdelivery end-to-end test\n';

test('two browsers transfer a file over WebRTC', async ({ browser }) => {
  const senderContext = await browser.newContext();
  const receiverContext = await browser.newContext();
  const sender = await senderContext.newPage();
  const receiver = await receiverContext.newPage();

  const senderErrors: string[] = [];
  const receiverErrors: string[] = [];
  sender.on('pageerror', (error) => senderErrors.push(error.message));
  receiver.on('pageerror', (error) => receiverErrors.push(error.message));

  await sender.goto('/');

  // Wait for a live drop code before touching the file input: the code only
  // appears after hydration and room creation, so the change handler is
  // guaranteed to be attached even on a slow CI runner.
  await expect(sender.getByTestId('drop-code')).toHaveText(/^[a-z0-9]{4}$/, {
    timeout: 45_000,
  });
  const code = (await sender.getByTestId('drop-code').textContent())?.trim();
  expect(code).toBeTruthy();

  await sender
    .locator('input[type="file"]')
    .first()
    .setInputFiles({
      name: 'hello.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from(CONTENT),
    });

  await receiver.goto(`/?code=${code}`);
  await expect(receiver.getByRole('status', { name: /connected with/i })).toBeVisible({
    timeout: 45_000,
  });

  // The tiles render a mobile and a desktop variant; only one is visible per viewport.
  await expect(receiver.getByText('hello.txt').filter({ visible: true })).toBeVisible({
    timeout: 30_000,
  });
  await expect(receiver.getByText('Checksum verified').filter({ visible: true })).toBeVisible({
    timeout: 30_000,
  });
  // The sender only reaches Done once the receiver confirms the file.
  await expect(sender.getByText(/· Done$/).filter({ visible: true })).toBeVisible({
    timeout: 30_000,
  });

  const downloadPromise = receiver.waitForEvent('download');
  await receiver.getByTitle('Download').filter({ visible: true }).click();
  const download = await downloadPromise;
  const path = await download.path();
  expect(path).toBeTruthy();
  const downloaded = await readFile(path!, 'utf8');
  expect(downloaded).toBe(CONTENT);

  expect(senderErrors).toEqual([]);
  expect(receiverErrors).toEqual([]);
});

test('multi-chunk file arrives intact', async ({ browser }) => {
  const content = Buffer.alloc(2.5 * 1024 * 1024, 0x41);
  const senderContext = await browser.newContext();
  const receiverContext = await browser.newContext();
  const sender = await senderContext.newPage();
  const receiver = await receiverContext.newPage();

  await sender.goto('/');
  await expect(sender.getByTestId('drop-code')).toHaveText(/^[a-z0-9]{4}$/, {
    timeout: 45_000,
  });
  const code = (await sender.getByTestId('drop-code').textContent())?.trim();

  await sender.locator('input[type="file"]').first().setInputFiles({
    name: 'big.bin',
    mimeType: 'application/octet-stream',
    buffer: content,
  });

  await receiver.goto(`/?code=${code}`);

  await expect(receiver.getByText('big.bin').filter({ visible: true })).toBeVisible({
    timeout: 30_000,
  });
  await expect(receiver.getByText('Checksum verified').filter({ visible: true })).toBeVisible({
    timeout: 60_000,
  });

  const downloadPromise = receiver.waitForEvent('download');
  await receiver.getByTitle('Download').filter({ visible: true }).click();
  const download = await downloadPromise;
  const path = await download.path();
  const stat = await readFile(path!);
  expect(stat.byteLength).toBe(content.byteLength);
  expect(stat.equals(content)).toBe(true);
});

test('slow digest still verifies the file', async ({ browser }) => {
  const senderContext = await browser.newContext();
  const receiverContext = await browser.newContext();

  // Load the sender's hash worker slowly so its digest arrives a few seconds
  // after the last byte. The receiver must wait for it instead of finalizing
  // unverified (or rejecting the file) the moment the bytes are in.
  await senderContext.route(/turbopack-worker|hash\.worker/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 4_000));
    await route.continue();
  });

  const sender = await senderContext.newPage();
  const receiver = await receiverContext.newPage();
  const content = Buffer.alloc(180 * 1024, 0x42);

  await sender.goto('/');
  await expect(sender.getByTestId('drop-code')).toHaveText(/^[a-z0-9]{4}$/, {
    timeout: 45_000,
  });
  const code = (await sender.getByTestId('drop-code').textContent())?.trim();
  expect(code).toBeTruthy();

  await sender.locator('input[type="file"]').first().setInputFiles({
    name: 'slow-digest.bin',
    mimeType: 'application/octet-stream',
    buffer: content,
  });

  await receiver.goto(`/?code=${code}`);
  await expect(receiver.getByText('slow-digest.bin').filter({ visible: true })).toBeVisible({
    timeout: 60_000,
  });
  await expect(receiver.getByText('Checksum verified').filter({ visible: true })).toBeVisible({
    timeout: 60_000,
  });
  await expect(sender.getByText(/· Done$/).filter({ visible: true })).toBeVisible({
    timeout: 60_000,
  });
});

test('a different BLAKE3 digest is rescued by the transport CRC32', async ({ browser }) => {
  const senderContext = await browser.newContext();
  const receiverContext = await browser.newContext();

  // Simulate a device whose BLAKE3 implementation disagrees with the sender's
  // and whose hash worker returns no CRC32 (exactly the false "checksum
  // mismatch" report). The receiver computes its own CRC32 while writing, so
  // the intact bytes must still verify.
  await receiverContext.addInitScript(() => {
    const Native = window.Worker;
    window.Worker = class extends Native {
      isHashWorker = false;
      constructor(url, options) {
        super(url, options);
        this.isHashWorker = /turbopack-worker/.test(String(url));
      }
      set onmessage(handler) {
        if (!this.isHashWorker) {
          super.onmessage = handler;
          return;
        }
        super.onmessage = (event) => {
          const data = event.data;
          if (data && typeof data === 'object' && data.hash) {
            data.hash = '0'.repeat(64);
            delete data.crc32;
          }
          handler(event);
        };
      }
      get onmessage() {
        return super.onmessage;
      }
    };
  });

  const sender = await senderContext.newPage();
  const receiver = await receiverContext.newPage();

  await sender.goto('/');
  await expect(sender.getByTestId('drop-code')).toHaveText(/^[a-z0-9]{4}$/, {
    timeout: 45_000,
  });
  const code = (await sender.getByTestId('drop-code').textContent())?.trim();

  await sender
    .locator('input[type="file"]')
    .first()
    .setInputFiles({
      name: 'crc-rescue.bin',
      mimeType: 'application/octet-stream',
      buffer: Buffer.alloc(180 * 1024, 0x43),
    });

  await receiver.goto(`/?code=${code}`);
  await expect(receiver.getByText('crc-rescue.bin').filter({ visible: true }).first()).toBeVisible({
    timeout: 60_000,
  });
  await expect(
    receiver.getByText('Checksum verified').filter({ visible: true }).first(),
  ).toBeVisible({
    timeout: 60_000,
  });

  const log = await receiver.evaluate(() => (window.airdelivery ? window.airdelivery.log() : ''));
  expect(log).toContain('BLAKE3 differed but CRC32 matched');
  expect(log).toContain('"verifiedBy":"crc32"');
});

test('debug log is opt-in from the Nerd? panel and stays enabled', async ({ browser }) => {
  const senderContext = await browser.newContext();
  const receiverContext = await browser.newContext();
  const sender = await senderContext.newPage();
  const receiver = await receiverContext.newPage();

  await sender.goto('/');
  await expect(sender.getByTestId('drop-code')).toHaveText(/^[a-z0-9]{4}$/, { timeout: 45_000 });
  const code = (await sender.getByTestId('drop-code').textContent())?.trim();
  await receiver.goto(`/?code=${code}`);
  await expect(receiver.getByRole('status', { name: /connected with/i })).toBeVisible({
    timeout: 45_000,
  });

  // The capsule is hidden until a developer opts in.
  await expect(receiver.getByTestId('debug-log-button')).toHaveCount(0);

  await receiver.getByText('Nerd?', { exact: true }).click();
  await receiver.getByRole('switch', { name: 'Show debug log button' }).click();
  await expect(receiver.getByTestId('debug-log-button')).toBeVisible();

  // The preference is remembered across reloads.
  await receiver.reload();
  await expect(receiver.getByTestId('debug-log-button')).toBeVisible({ timeout: 20_000 });

  await receiver.getByTestId('debug-log-button').click();
  const panel = receiver.getByRole('dialog', { name: 'Debug log' });
  await expect(panel).toBeVisible();
  await expect(panel).toContainText('Stored in this tab only');

  // Filtering narrows the visible entries without clearing the buffer.
  await panel.getByLabel('Filter debug log').fill('debug capture');
  await expect(panel).toContainText('Debug capture installed');
});
