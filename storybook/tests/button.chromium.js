import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { PNG } from 'pngjs';
import { contrast } from '../../core/foundations/colors/scripts/color-contrast.js';
import { openStory, pixel, rgb } from './browser.js';

const story = 'компоненты-кнопка--button';
const { color, measurement, shape, typescale } = JSON.parse(readFileSync('storybook-static/tokens.json')).ds.sys;

function darken(hex, factor) {
  return '#' + hex.slice(1).match(/../g).map(channel =>
    Math.round(parseInt(channel, 16) * factor).toString(16).padStart(2, '0')).join('').toUpperCase();
}

async function checkButton(page, button, theme, factor, focus) {
  const box = await button.boundingBox();
  const image = PNG.sync.read(await page.screenshot());
  const fill = pixel(image, box.x + 5, box.y + box.height / 2);
  assert.equal(fill, darken(color.primary[theme], factor));
  const style = await button.evaluate(el => {
    const s = getComputedStyle(el);
    return {
      ink: s.color, radius: s.borderRadius, shadow: s.boxShadow,
      outline: s.outlineStyle === 'none' ? null : [s.outlineStyle, s.outlineWidth, s.outlineOffset],
    };
  });
  assert.equal(style.radius, shape.corner.medium + 'px');
  assert.equal(style.ink, rgb(color['on-primary'][theme]));
  assert.ok(contrast(color['on-primary'][theme], fill) >= 4.5);
  assert.equal(style.shadow !== 'none', factor === 0.92);
  assert.deepEqual(style.outline, focus ? ['solid', '2px', '2px'] : null);
  if (focus) {
    // Внизу тень ближе всего к внутренней стороне контура.
    const at = delta => pixel(image, box.x + box.width / 2, Math.round(box.y + box.height) + delta);
    assert.equal(at(1), color.surface[theme]);
    assert.equal(at(3), color.focus[theme]);
    for (const background of [at(1), at(4)]) assert.ok(contrast(at(3), background) >= 3);
  }
}

for (const theme of ['light', 'dark']) {
  test(`Кнопка · ${theme} · контраст, фокус с наведением, нажатие и недоступность`, async t => {
    const page = await openStory(t, story);
    await page.locator(`.scheme-picker [value="${theme}"]`).check();
    const button = page.getByRole('button', { name: 'Сохранить', exact: true });
    const output = page.locator('.action-info output');
    await checkButton(page, button, theme, 1, false);
    await page.locator('[name="text"]:checked').focus();
    await page.keyboard.press('Tab');
    await checkButton(page, button, theme, 1, true);
    await button.hover();
    await checkButton(page, button, theme, 0.92, true);
    await page.keyboard.down('Space');
    await checkButton(page, button, theme, 0.88, true);
    await page.keyboard.up('Space');
    assert.equal(await output.innerText(), 'Нажатий: 1');
    await page.keyboard.press('Enter');
    assert.equal(await output.innerText(), 'Нажатий: 2');
    await page.mouse.click(1, 1);
    await button.hover();
    await checkButton(page, button, theme, 0.92, false);
    await page.mouse.down();
    await checkButton(page, button, theme, 0.88, false);
    await page.mouse.move(1, 1);
    await page.mouse.up();
    assert.equal(await output.innerText(), 'Нажатий: 2');
    await button.click();
    assert.equal(await output.innerText(), 'Нажатий: 3');

    const disabled = page.getByRole('button', { name: 'Недоступно' });
    assert.ok(await disabled.isDisabled());
    await disabled.hover();
    await disabled.click({ force: true });
    assert.equal(await output.innerText(), 'Нажатий: 3');
    const ink = rgb(color['on-surface'][theme]);
    const paints = await disabled.evaluate(el => {
      const s = getComputedStyle(el);
      const canvas = document.createElement('canvas').getContext('2d');
      return [s.backgroundColor, s.color].map(c => {
        canvas.fillStyle = c;
        canvas.fillRect(0, 0, 1, 1);
        const channels = [...canvas.getImageData(0, 0, 1, 1).data];
        canvas.clearRect(0, 0, 1, 1);
        return channels;
      });
    });
    for (const [i, alpha] of [0.12, 0.38].entries()) {
      const channels = paints[i];
      assert.equal(channels[3], Math.round(255 * alpha));
      // При хранении полупрозрачного пикселя браузер округляет каналы.
      ink.match(/\d+/g).forEach((value, j) => assert.ok(Math.abs(value - channels[j]) <= 0.5 / alpha + 1));
    }
    await page.getByRole('button', { name: 'Отправить' }).focus();
    await page.keyboard.press('Tab');
    assert.ok(await page.locator('.narrow button').first().evaluate(el => el === document.activeElement));
  });
}

test('Перенос подписи и иконка с обеих сторон при изменении размера текста', async t => {
  const page = await openStory(t, story, { viewport: { width: 320, height: 900 } });
  const label = typescale['label-large'];
  for (const scale of [1, 1.25, 2]) {
    await page.locator(`[name="text"][value="${scale}"]`).check();
    const line = label['line-height'] * scale;
    const buttons = await page.locator('.narrow button').evaluateAll(elements => elements.map(el => {
      const icon = el.querySelector('.icon');
      const box = el.getBoundingClientRect();
      const text = el.querySelector('.content span').getBoundingClientRect();
      const picture = icon?.getBoundingClientRect();
      const style = getComputedStyle(el);
      return {
        width: box.width, height: box.height, overflow: el.scrollWidth > el.clientWidth,
        size: parseFloat(style.fontSize), weight: Number(style.fontWeight), tracking: parseFloat(style.letterSpacing),
        textHeight: text.height, top: text.y - box.y, padding: parseFloat(style.paddingLeft),
        icon: icon && [picture.width, picture.height, picture.y - text.y, icon.ariaHidden,
          picture.x < text.x ? text.left - picture.right : text.right - picture.left],
      };
    }));
    assert.equal(buttons.length, 3);
    for (const [i, b] of buttons.entries()) {
      assert.equal(b.width, 200);
      assert.equal(b.overflow, false);
      assert.equal(b.size, label.size * scale);
      assert.equal(b.weight, label.weight);
      assert.equal(b.tracking, label.tracking * scale);
      assert.ok(b.textHeight > line && b.textHeight % line === 0);
      assert.equal(b.top, measurement.space125);
      assert.equal(b.padding, measurement.space200);
      assert.equal(b.height, b.textHeight + 2 * measurement.space125);
      const gap = measurement.space100;
      assert.deepEqual(b.icon, i === 0 ? null : [line, line, 0, 'true', i === 1 ? gap : -gap]);
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
});

test('После касания нет зависшего наведения, действие происходит один раз', async t => {
  const page = await openStory(t, story, { hasTouch: true, colorScheme: 'light' });
  const add = page.getByRole('button', { name: 'Добавить', exact: true });
  await add.tap();
  assert.equal(await page.locator('.action-info output').innerText(), 'Нажатий: 1');
  // Chromium может удерживать :active ещё несколько кадров после касания.
  await page.waitForFunction(() => !document.querySelector('.button-guide button:active'), null, { timeout: 2000 });
  assert.deepEqual(await add.evaluate(el => {
    const s = getComputedStyle(el);
    return [s.backgroundColor, s.boxShadow];
  }), [rgb(color.primary.light), 'none']);
});

test('В режиме принудительных цветов граница и фокус видны одновременно, размер сохранён', async t => {
  const page = await openStory(t, story);
  const add = page.getByRole('button', { name: 'Добавить', exact: true });
  const original = await add.boundingBox();
  await page.emulateMedia({ forcedColors: 'active' });
  await page.getByRole('button', { name: 'Сохранить' }).focus();
  await page.keyboard.press('Tab');
  assert.deepEqual(await add.boundingBox(), original);
  assert.deepEqual(await add.evaluate(el => {
    const s = getComputedStyle(el);
    return [s.borderWidth, s.outlineWidth, s.outlineOffset, getComputedStyle(el.querySelector('.icon')).forcedColorAdjust];
  }), ['1px', '2px', '2px', 'none']);
  // Дополнительный слой может закрыть границу, даже если она есть в стилях.
  const image = PNG.sync.read(await page.screenshot());
  const bottom = Math.round(original.y + original.height);
  const at = delta => pixel(image, original.x + original.width / 2, bottom + delta);
  assert.notEqual(at(-1), at(-2), 'Граница слилась с заливкой');
  assert.notEqual(at(-1), at(0), 'Граница слилась с зазором');
  assert.notEqual(at(1), at(2), 'Контур слился с зазором');
  assert.notEqual(at(3), at(4), 'Контур слился с фоном');
});

test('Радиус образца берётся из CSS, подпись из JSON, в том числе с другим префиксом', async t => {
  const page = await openStory(t, story);
  const css = readFileSync('storybook-static/tokens.css', 'utf8');
  const { ds } = JSON.parse(readFileSync('storybook-static/tokens.json'));
  const original = ds.sys.shape.corner.medium;
  let prefix = 'ds';
  let radius = original + 1;
  await page.route('**/tokens.css', route => route.fulfill({
    contentType: 'text/css',
    body: css.replaceAll('--ds-', '--' + prefix + '-') +
      `\n:root { --${prefix}-sys-shape-corner-medium: ${radius}px; }`,
  }));
  await page.route('**/tokens.json', route => route.fulfill({ json: { [prefix]: ds } }));
  async function check() {
    await page.reload();
    const label = await page.locator('.action-info span').innerText();
    assert.ok(label.includes(`Радиус ${ds.sys.shape.corner.medium} ·`), label);
    assert.equal(await page.locator('button.action').first().evaluate(el => getComputedStyle(el).borderRadius), radius + 'px');
  }
  for (prefix of ['ds', 'alpha']) {
    await check();
    ds.sys.shape.corner.medium = radius + 1;
    await check();
    radius = ds.sys.shape.corner.medium;
    await check();
    radius++;
  }
});
