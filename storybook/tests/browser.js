import assert from 'node:assert/strict';
import { after, before } from 'node:test';
import { chromium } from 'playwright';
import { preview } from 'vite';

let server;
let browser;

before(async () => {
  server = await preview({
    configFile: false, build: { outDir: 'storybook-static' }, preview: { host: '127.0.0.1', port: 0 },
  });
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
});

after(async () => {
  await browser?.close();
  await server?.close();
});

export async function openStory(t, id, options = {}, beforeOpen) {
  const page = await browser.newPage({ baseURL: server.resolvedUrls.local[0], viewport: { width: 1280, height: 1000 }, ...options });
  t.after(() => page.close());
  await beforeOpen?.(page);
  const response = await page.goto(`iframe.html?id=${id}&viewMode=story`);
  assert.equal(response.status(), 200, 'Не удалось загрузить пример ' + id);
  await page.locator('.scheme-picker').waitFor();
  await page.evaluate(() => document.fonts.ready);
  return page;
}

export function rgb(hex) {
  return `rgb(${hex.slice(1).match(/../g).map(channel => parseInt(channel, 16)).join(', ')})`;
}

export function pixel(image, x, y) {
  const offset = (Math.floor(y) * image.width + Math.floor(x)) * 4;
  return '#' + image.data.subarray(offset, offset + 3).toString('hex').toUpperCase();
}
