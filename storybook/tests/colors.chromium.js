import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';
import { preview } from 'vite';
import { contrast, formatContrast } from '../../core/foundations/colors/scripts/color-contrast.js';

const { color } = JSON.parse(readFileSync('storybook-static/tokens.json')).ds.sys;
const surfaces = ['surface', 'surface-dim', 'surface-bright', 'surface-container-lowest',
  'surface-container-low', 'surface-container', 'surface-container-high', 'surface-container-highest'];
const roles = ['on-surface', 'on-surface-variant', 'link', 'caption', 'outline', 'focus'];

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

async function openStory(t, id) {
  const page = await browser.newPage({ baseURL: server.resolvedUrls.local[0], viewport: { width: 1280, height: 1000 } });
  t.after(() => page.close());
  await page.goto(`iframe.html?id=${id}&viewMode=story`);
  await page.locator('.scheme-picker').waitFor();
  await page.evaluate(() => document.fonts.ready);
  return page;
}

function rgb(hex) {
  return `rgb(${hex.slice(1).match(/../g).map(channel => parseInt(channel, 16)).join(', ')})`;
}

async function checkSurface(page, theme, background, samples, labels) {
  await page.locator(`input[name="surface-role"][value="${background}"]`).check();
  const cards = await page.locator('.surface-picker color-pair:visible').evaluateAll(elements => elements.map(card => {
    const swatch = card.querySelector('.color-swatch');
    const sample = getComputedStyle(swatch.querySelector('span'));
    const output = card.querySelector('output');
    return {
      role: output.dataset.foreground,
      background: output.dataset.background,
      minimum: Number(output.dataset.minimum),
      text: output.textContent,
      labels: [...card.querySelectorAll('label > code')].map(code => code.textContent),
      fill: getComputedStyle(swatch).backgroundColor,
      ink: sample.color,
      border: parseFloat(sample.borderTopWidth) > 0 && sample.borderTopColor,
      outline: parseFloat(sample.outlineWidth) > 0 && sample.outlineColor,
      decoration: sample.textDecorationLine,
    };
  }));
  const label = `${theme} · ${background}`;
  assert.deepEqual(cards.map(card => card.role).sort(), roles.toSorted(), label);
  for (const card of cards) {
    const { role } = card;
    const message = `${label} · ${role}`;
    const ink = samples[role][theme];
    const fill = samples[background][theme];
    const minimum = ['outline', 'focus'].includes(role) ? 3 : 4.5;
    const ratio = contrast(ink, fill);
    const warning = ratio < minimum ? ` · минимум ${formatContrast(minimum, {})}` : '';
    assert.equal(card.background, background, message);
    assert.deepEqual(card.labels, [labels[background][theme], labels[role][theme]], message);
    assert.equal(card.fill, rgb(fill), message);
    assert.equal(card.ink, rgb(ink), message);
    if (role === 'link') assert.equal(card.decoration, 'underline', message);
    if (role === 'focus') assert.equal(card.outline, rgb(ink), message);
    if (role === 'outline') assert.equal(card.border, rgb(ink), message);
    assert.equal(card.minimum, minimum, message);
    assert.equal(card.text, `Контраст ${formatContrast(ratio, { minimum })}${warning}`, message);
  }
}

test('Восемь фонов, шесть ролей и контраст в каждой теме', async t => {
  const page = await openStory(t, 'стили-цвет--color');
  for (const theme of ['light', 'dark']) {
    await page.locator(`.scheme-picker [value="${theme}"]`).check();
    for (const background of surfaces) await checkSurface(page, theme, background, color, color);
  }
});

test('Образцы и контраст следуют CSS, подписи — JSON, в том числе после сброса', async t => {
  const page = await openStory(t, 'стили-цвет--color');
  const changed = structuredClone(color);
  changed.link.light = changed['surface-dim'].light;
  await page.route('**/tokens.css', route => route.fulfill({
    contentType: 'text/css',
    body: readFileSync('storybook-static/tokens.css', 'utf8') + `\n:root { --ds-sys-color-link: ${changed.link.light}; }`,
  }));
  await page.reload();
  await checkSurface(page, 'light', 'surface-dim', changed, color);
  const card = page.locator('.surface-picker color-pair:visible').filter({ has: page.locator('.sample-link') });
  await card.locator('[name="link"]').fill('#123456');
  await card.getByRole('button', { name: 'Сбросить' }).click();
  await checkSurface(page, 'light', 'surface-dim', changed, color);

  await page.unroute('**/tokens.css');
  const tokens = JSON.parse(readFileSync('storybook-static/tokens.json'));
  tokens.ds.sys.color = changed;
  await page.route('**/tokens.json', route => route.fulfill({ json: tokens }));
  await page.reload();
  await checkSurface(page, 'light', 'surface-dim', color, changed);
});

function pixel(image, x, y) {
  const offset = (Math.floor(y) * image.width + Math.floor(x)) * 4;
  return '#' + image.data.subarray(offset, offset + 3).toString('hex').toUpperCase();
}

test('Tab проходит все карточки «Обзора», внешний контур виден на фоне темы с четырёх сторон', async t => {
  const page = await openStory(t, 'стили-обзор--overview');
  await checkFocus(page);
  // При малом шаге отступов вокруг контура всё равно должна оставаться поверхность темы.
  await page.setViewportSize({ width: 360, height: 1600 });
  await page.addStyleTag({ content: ':root { --ds-sys-measurement-space100: 2px; --ds-sys-measurement-space200: 4px; }' });
  await checkFocus(page);
});

async function checkFocus(page) {
  const cards = page.locator('.topics a');
  assert.equal(await cards.count(), 6);
  for (const theme of ['light', 'dark']) {
    const radio = page.locator(`.scheme-picker [value="${theme}"]`);
    await radio.check();
    await radio.focus();
    for (const card of await cards.all()) {
      await page.keyboard.press('Tab');
      const message = `${theme} · ${await card.innerText()}`;
      const { visible, width, offset } = await card.evaluate(link => {
        const style = getComputedStyle(link);
        return {
          visible: link.matches(':focus-visible') && style.outlineStyle !== 'none',
          width: parseFloat(style.outlineWidth), offset: parseFloat(style.outlineOffset),
        };
      });
      assert.ok(visible && width > 0 && offset > 0, message);
      const box = await card.boundingBox();
      const image = PNG.sync.read(await page.screenshot());
      // В середине каждой стороны сравниваем пиксель линии с фоном по обе стороны от неё.
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const at = distance => pixel(image, box.x + box.width / 2 + dx * (box.width / 2 + distance),
          box.y + box.height / 2 + dy * (box.height / 2 + distance));
        const line = at(offset + width / 2);
        assert.equal(line, color.focus[theme], message);
        for (const background of [at(offset / 2), at(offset + width + 1)]) {
          assert.equal(background, color.surface[theme], message);
          assert.ok(contrast(line, background) >= 3, `${message} · ${line} на ${background}`);
        }
      }
    }
  }
}
