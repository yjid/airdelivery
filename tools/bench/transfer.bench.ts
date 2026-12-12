import { expect, test } from '@playwright/test';

const SIZE_MB = 40;
const SIZE = SIZE_MB * 1024 * 1024;

test(`measure a ${SIZE_MB} MB browser-to-browser transfer`, async ({ browser }) => {
  const senderContext = await browser.newContext();
  const receiverContext = await browser.newContext();
  const sender = await senderContext.newPage();
  const receiver = await receiverContext.newPage();

  await sender.goto('/');
  await sender
    .locator('input[type="file"]')
    .first()
    .setInputFiles({
      name: 'benchmark.bin',
      mimeType: 'application/octet-stream',
      buffer: Buffer.alloc(SIZE, 0x5a),
    });
  await expect(sender.getByTestId('drop-code')).toHaveText(/^[a-z0-9]{4}$/, {
    timeout: 20_000,
  });
  const code = (await sender.getByTestId('drop-code').textContent())?.trim();

  const start = Date.now();
  await receiver.goto(`/?code=${code}`);
  await expect(receiver.getByText('Checksum verified').filter({ visible: true })).toBeVisible({
    timeout: 180_000,
  });
  const seconds = (Date.now() - start) / 1000;

  console.log('');
  console.log(
    `[bench] ${SIZE_MB} MB in ${seconds.toFixed(2)} s  →  ${(SIZE_MB / seconds).toFixed(1)} MB/s`,
  );
  console.log('[bench] direct WebRTC DataChannel, two local Chromium contexts');
  console.log('');
});
