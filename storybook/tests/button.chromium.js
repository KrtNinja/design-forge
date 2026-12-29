import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { PNG } from 'pngjs';
import { readToken } from '../../tests/docs.js';
import { contrast } from '../../core/foundations/colors/scripts/color-contrast.js';
import { checkBorder, focusStart, focusEnd, focusDimensions } from './button-border.js';
import { openStory, pixel, rgb } from './browser.js';

const story = 'компоненты-кнопка--button';
const tokens = JSON.parse(readFileSync('storybook-static/tokens.json'));
const values = JSON.parse(readFileSync('storybook-static/tokens.json'),
  (key, node) => key === '$type' ? undefined : node?.$value ?? node);
const { color, state } = values.ds.sys;
const spec = values.ds.comp.button;
const read = ref => readToken(tokens, ref.slice('{ds.'.length, -1));
const sizes = { XS: spec.xsmall, S: spec.small, M: spec.medium };
const opacity = key => state[key]['state-layer-opacity'] / 100;

function darken(hex, factor) {
  return '#' + hex.slice(1).match(/../g).map(channel =>
    Math.round(parseInt(channel, 16) * factor).toString(16).padStart(2, '0')).join('').toUpperCase();
}

async function settledRadius(button) {
  return button.evaluate(async el => {
    await Promise.all(el.getAnimations().map(animation => animation.finished));
    return getComputedStyle(el).borderRadius;
  });
}

async function checkButton(page, button, theme, mode, focus) {
  const factor = mode === 'rest' ? 1 : 1 - opacity(mode);
  const radius = read((mode === 'pressed' ? spec.small.pressed : spec.small).container.shape);
  assert.equal(await settledRadius(button), radius + 'px');
  const box = await button.boundingBox();
  const image = PNG.sync.read(await page.screenshot());
  const fill = pixel(image, box.x + 5, box.y + box.height / 2);
  assert.equal(fill, darken(color.primary[theme], factor));
  const style = await button.evaluate(el => {
    const s = getComputedStyle(el);
    return {
      ink: s.color, shadow: s.boxShadow,
      outline: s.outlineStyle === 'none' ? null : [s.outlineStyle, s.outlineWidth, s.outlineOffset],
    };
  });
  assert.equal(style.ink, rgb(color['on-primary'][theme]));
  assert.ok(contrast(color['on-primary'][theme], fill) >= 4.5);
  assert.equal(style.shadow !== 'none', mode === 'hover');
  assert.deepEqual(style.outline, focus ? ['solid', ...focusDimensions] : null);
  if (focus) {
    // Внизу тень ближе всего к внутренней стороне контура.
    const at = delta => pixel(image, box.x + box.width / 2, Math.round(box.y + box.height) + delta);
    assert.equal(at(focusStart - 1), color.surface[theme]);
    assert.equal(at(focusStart), color.focus[theme]);
    for (const background of [at(focusStart - 1), at(focusEnd)]) assert.ok(contrast(at(focusStart), background) >= 3);
  }
}

for (const theme of ['light', 'dark']) {
  test(`Кнопка · ${theme} · контраст, фокус с наведением, нажатие и недоступность`, async t => {
    const page = await openStory(t, story);
    await page.locator(`.scheme-picker [value="${theme}"]`).check();
    const button = page.getByRole('button', { name: 'Сохранить', exact: true });
    const output = page.locator('.action-info output');
    await checkButton(page, button, theme, 'rest', false);
    await page.locator('[name="icon-bounds"]').focus();
    await page.keyboard.press('Tab');
    await checkButton(page, button, theme, 'rest', true);
    await button.hover();
    await checkButton(page, button, theme, 'hover', true);
    await page.keyboard.down('Space');
    await checkButton(page, button, theme, 'pressed', true);
    await page.keyboard.up('Space');
    assert.equal(await output.innerText(), 'Нажатий: 1');
    await page.keyboard.press('Enter');
    assert.equal(await output.innerText(), 'Нажатий: 2');
    await page.mouse.click(1, 1);
    await button.hover();
    await checkButton(page, button, theme, 'hover', false);
    await page.mouse.down();
    await checkButton(page, button, theme, 'pressed', false);
    await page.mouse.move(1, 1);
    await page.mouse.up();
    assert.equal(await settledRadius(button), read(spec.small.container.shape) + 'px');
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
    for (const [i, alpha] of [spec.filled.disabled.container.opacity / 100, opacity('disabled')].entries()) {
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

test('Радиус меняется в обе стороны без сдвига, при ограничении движения — сразу', async t => {
  const page = await openStory(t, story, { reducedMotion: 'no-preference' });
  const add = page.getByRole('button', { name: 'Добавить' });
  const original = await add.boundingBox();
  const normal = read(spec.small.container.shape) + 'px';
  const small = read(spec.small.pressed.container.shape) + 'px';
  const samples = await page.locator('.snapshots .action').evaluateAll(elements =>
    Object.fromEntries(elements.map(el => [el.dataset.state, getComputedStyle(el).borderRadius])));
  assert.deepEqual(samples, { rest: normal, hover: normal, focus: normal, pressed: small, loading: normal, disabled: normal });
  assert.deepEqual(await add.evaluate(el => {
    const s = getComputedStyle(el);
    return [s.transitionProperty, s.transitionDuration, s.transitionTimingFunction];
  }), ['border-radius', spec.motion.shape.duration / 1000 + 's', spec.motion.shape.easing]);
  await add.focus();
  for (const reducedMotion of ['no-preference', 'reduce']) {
    await page.emulateMedia({ reducedMotion });
    await page.keyboard.down('Space');
    if (reducedMotion === 'reduce') {
      assert.equal(await add.evaluate(el => getComputedStyle(el).transitionDuration), '0s');
    }
    assert.equal(await settledRadius(add), small);
    assert.deepEqual(await add.boundingBox(), original);
    assert.equal(await settledRadius(page.locator('button.action:disabled')), normal);
    await page.keyboard.up('Space');
    assert.equal(await settledRadius(add), normal);
  }
});

test('Перенос подписи и иконка с обеих сторон при изменении размера текста', async t => {
  const page = await openStory(t, story, { viewport: { width: 320, height: 900 } });
  const label = read(spec.small['label-text']);
  await page.locator('[name="icon-bounds"]').check();
  for (const scale of [1, 1.25, 2]) {
    await page.locator(`[name="text"][value="${scale}"]`).check();
    const line = label['line-height'] * scale;
    const buttons = await page.locator('.narrow button').evaluateAll(elements => elements.map(el => {
      const icon = el.querySelector('.icon');
      const box = el.getBoundingClientRect();
      const text = el.querySelector('.content span').getBoundingClientRect();
      const picture = icon?.getBoundingClientRect();
      const row = el.querySelector('.content');
      const bounds = getComputedStyle(row, '::after');
      const style = getComputedStyle(el);
      return {
        bounds: bounds.content === 'none' ? null : [
          bounds.width, bounds.height, bounds.top, icon === row.firstElementChild ? bounds.left : bounds.right,
          bounds.outlineStyle, bounds.outlineWidth,
        ],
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
      assert.equal(b.top, read(spec.small['vertical-space']));
      assert.equal(b.padding, read(spec.small['leading-space']));
      assert.equal(b.height, b.textHeight + 2 * read(spec.small['vertical-space']));
      const gap = read(spec.small['icon-label-space']);
      assert.deepEqual(b.icon, i === 0 ? null : [line, line, 0, 'true', i === 1 ? gap : -gap]);
      assert.deepEqual(b.bounds, i === 0 ? null : [line + 'px', line + 'px', '0px', '0px', 'dashed', '1px']);
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
});

test('Сенсорный экран · удержание, отмена и отпускание касания', t => checkTouch(t, true));
test('Сенсорный экран и мышь · наведение только при движении мыши', t => checkTouch(t, false));

async function checkTouch(t, mobile) {
  const page = await openStory(t, story, {
    isMobile: mobile, hasTouch: mobile, colorScheme: 'light', viewport: { width: 820, height: 1100 },
  });
  // Во втором случае отправляем касание, сохраняя наведение основной мыши.
  assert.equal(await page.evaluate(() => matchMedia('(hover: hover)').matches), !mobile);
  await page.mouse.move(1, 1);
  const add = page.getByRole('button', { name: 'Добавить', exact: true });
  const output = page.locator('.action-info output');
  const box = await add.boundingBox();
  const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const session = await page.context().newCDPSession(page);
  const touch = type => session.send('Input.dispatchTouchEvent', {
    type, touchPoints: type === 'touchStart' ? [point] : [],
  });
  for (const event of ['touchCancel', 'touchEnd']) {
    await touch('touchStart');
    await checkButton(page, add, 'light', 'pressed', false);
    assert.equal(await output.innerText(), 'Нажатий: 0');
    await touch(event);
    if (event === 'touchEnd') {
      // После click Chromium ещё может имитировать наведение и показывать подсветку касания.
      await page.waitForFunction(() => document.querySelector('.action-info output').value === 'Нажатий: 1', null, { timeout: 2000 });
      await page.waitForTimeout(300);
    }
    // Chromium может удерживать :active ещё несколько кадров после касания.
    await page.waitForFunction(() => !document.querySelector('.button-guide button:active'), null, { timeout: 2000 });
    await checkButton(page, add, 'light', 'rest', false);
    assert.equal(await output.innerText(), event === 'touchCancel' ? 'Нажатий: 0' : 'Нажатий: 1');
  }
  if (!mobile) {
    await add.hover();
    await checkButton(page, add, 'light', 'hover', false);

    // Движение мыши во время касания не должно возвращать тень наведения.
    await page.getByRole('button', { name: 'Сохранить', exact: true }).focus();
    await page.keyboard.press('Tab');
    await checkButton(page, add, 'light', 'hover', true);
    await touch('touchStart');
    await page.mouse.move(point.x + 2, point.y);
    await checkButton(page, add, 'light', 'pressed', true);
    await touch('touchCancel');
    assert.equal(await output.innerText(), 'Нажатий: 1');
  }
}

test('При уменьшении текста свободное место делится поровну, при увеличении растёт иконка', async t => {
  const page = await openStory(t, story);
  const add = page.getByRole('button', { name: 'Добавить', exact: true });
  for (const scale of [0.75, 2]) {
    await page.evaluate(factor => { document.documentElement.style.fontSize = factor * 100 + '%'; }, scale);
    const line = read(spec.small['label-text'])['line-height'] * scale;
    const height = Math.max(spec.small.container['min-height'], line + 2 * read(spec.small['vertical-space']));
    assert.deepEqual(await add.evaluate(el => {
      const box = el.getBoundingClientRect();
      const icon = el.querySelector('.icon').getBoundingClientRect();
      return [box.height, icon.width, icon.height, icon.top - box.top, box.bottom - icon.bottom];
    }), [height, line, line, (height - line) / 2, (height - line) / 2]);
  }
});

function checkIcon(image, icon) {
  const background = pixel(image, icon.x - 3, icon.y + icon.height / 2);
  let visible = 0;
  for (let x = 1; x < icon.width - 1; x++) {
    for (let y = 1; y < icon.height - 1; y++) {
      if (pixel(image, icon.x + x, icon.y + y) !== background) visible++;
    }
  }
  assert.ok(visible > 0 && visible < (icon.width - 2) * (icon.height - 2), 'Должен быть виден рисунок SVG');
}

async function checkButtonFrame(page, button, original, { focused, forced, outlined }) {
  assert.equal(await button.evaluate(el => el.matches(':focus-visible')), focused);
  assert.deepEqual(await button.boundingBox(), original);
  const image = PNG.sync.read(await page.screenshot());
  checkIcon(image, await button.locator('.icon').boundingBox());
  if (forced || outlined) checkBorder(image, original, focused);
  if (forced && focused) {
    assert.deepEqual(await button.evaluate(el => {
      const s = getComputedStyle(el);
      return [s.borderWidth, s.outlineWidth, s.outlineOffset, getComputedStyle(el.querySelector('.icon')).forcedColorAdjust];
    }), [spec.small.outlined.outline.width + 'px', ...focusDimensions, 'none']);
  }
}

test('Рамка и иконка до и после Tab в обычных и принудительных цветах', async t => {
  const page = await openStory(t, story, { reducedMotion: 'reduce' });
  const button = page.getByRole('button', { name: 'Добавить', exact: true });
  const previous = page.getByRole('button', { name: 'Сохранить', exact: true });
  for (const colorScheme of ['light', 'dark']) {
    await page.locator(`.scheme-picker [value="${colorScheme}"]`).check();
    for (const variant of variants) {
      await page.emulateMedia({ colorScheme, forcedColors: 'none' });
      await page.selectOption('[name=variant]', variant);
      const original = await button.boundingBox();
      const outlined = variant === 'Outlined';
      for (const forced of [false, true]) {
        await page.emulateMedia({ colorScheme, forcedColors: forced ? 'active' : 'none' });
        await previous.focus();
        const check = focused => checkButtonFrame(page, button, original, { focused, forced, outlined });
        await check(false);
        await page.keyboard.press('Tab');
        await check(true);
        if (outlined && !forced) {
          await button.hover();
          await check(true);
          await page.keyboard.down('Space');
          await check(true);
          await page.keyboard.up('Space');
          await page.mouse.move(1, 1);
        }
      }
    }
  }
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
      `\n:root { --${prefix}-sys-shape-corner-medium: ${radius}px; --${prefix}-sys-shape-corner-small: ${radius - 1}px; }`,
  }));
  await page.route('**/tokens.json', route => route.fulfill({ contentType: 'application/json',
    body: JSON.stringify({ [prefix]: ds }).replaceAll('{ds.', '{' + prefix + '.') }));
  async function check() {
    await page.reload();
    const label = (await page.locator('.action-info span').innerText()).replaceAll('\u00a0', ' ');
    assert.ok(label.includes(`Радиус при нажатии ${ds.sys.shape.corner.medium} → ${ds.sys.shape.corner.small} ·`), label);
    assert.equal(await page.locator('button.action').first().evaluate(el => getComputedStyle(el).borderRadius), radius + 'px');
    const pressed = page.locator('.snapshots [data-state="pressed"]');
    assert.equal(await pressed.evaluate(el => getComputedStyle(el).borderRadius), (radius - 1) + 'px');
  }
  for (prefix of ['ds', 'alpha']) {
    await check();
    ds.sys.shape.corner.medium = radius + 1;
    ds.sys.shape.corner.small = radius;
    await check();
    radius = ds.sys.shape.corner.medium;
    await check();
    radius++;
  }
});

const variants = ['Filled', 'Tonal', 'Elevated', 'Outlined', 'Text'];
const roles = ['default', 'primary', 'secondary', 'tertiary', 'success', 'warning', 'error', 'info'];

test('Загрузка сохраняет размеры, подпись, роль и оформление в покое', async t => {
  const page = await openStory(t, story, { reducedMotion: 'reduce' });
  const samples = page.locator('.live .action, .narrow .action, .comparison .action');
  const appearance = () => samples.evaluateAll(nodes => nodes.map(el => {
    const s = getComputedStyle(el);
    const { x, y, width, height } = el.getBoundingClientRect();
    return [x, y + scrollY, width, height, s.backgroundColor, s.border, s.borderRadius, s.boxShadow, s.color];
  }));
  for (const [theme, width, scale] of [['light', 'content', 1], ['dark', 'wide', 2]]) {
    await page.locator(`[name=color-scheme][value="${theme}"]`).check();
    await page.selectOption('[name=width]', width);
    await page.locator(`[name=text][value="${scale}"]`).check();
    await page.selectOption('[name=tone]', 'warning');
    const rest = await appearance();
    await page.locator('[name=loading][value=always]').check();
    assert.deepEqual(await appearance(), rest);
    assert.ok(await page.getByRole('button', { name: 'Добавить' }).isDisabled());
    const indicators = await samples.evaluateAll(nodes => nodes.filter(el => el.querySelector('.content')).map(el => {
      const ring = getComputedStyle(el, '::after');
      return [el.dataset.size, ring.width, ring.height, ring.borderLeftColor, getComputedStyle(el).color,
        ring.animationName, getComputedStyle(el.querySelector('.content')).opacity];
    }));
    assert.equal(indicators.length, 6 + variants.length * (roles.length + Object.keys(sizes).length));
    for (const [size, w, h, ink, expected, animation, opacity] of indicators) {
      const side = read(sizes[size].icon.size) * scale + 'px';
      assert.deepEqual([w, h, ink, animation, opacity], [side, side, expected, 'none', '0']);
    }
    await page.locator('[name=loading][value=off]').check();
    assert.deepEqual(await appearance(), rest);
    assert.equal(await page.locator('button.action:disabled').innerText(), 'Недоступно');
  }
});

test('Загрузка по нажатию блокирует повтор, завершается и не перехватывает фокус', async t => {
  const page = await openStory(t, story, { hasTouch: true, reducedMotion: 'no-preference' });
  await page.clock.install();
  await page.locator('[name=loading][value=click]').check();
  const button = page.getByRole('button', { name: 'Сохранить', exact: true });
  const output = page.locator('.action-info output');
  await button.press('Enter');
  assert.ok(await button.isDisabled());
  assert.equal(await button.getAttribute('aria-busy'), 'true');
  assert.notEqual(await button.evaluate(el => getComputedStyle(el, '::after').animationName), 'none');
  await button.click({ force: true });
  await button.tap({ force: true });
  await page.keyboard.press('Space');
  await page.keyboard.press('Enter');
  assert.equal(await output.innerText(), 'Нажатий: 1 · Загрузка');
  await page.clock.fastForward(2000);
  assert.ok(await button.isEnabled());
  assert.equal(await button.getAttribute('aria-busy'), 'false');
  assert.equal(await output.innerText(), 'Нажатий: 1 · Готово');
  await button.press('Space');
  const next = page.getByRole('button', { name: 'Добавить' });
  await next.focus();
  await page.clock.fastForward(2000);
  assert.ok(await next.evaluate(el => el === document.activeElement));
  assert.equal(await output.innerText(), 'Нажатий: 2 · Готово');
  await next.click();
  await page.locator('[name=loading][value=always]').check();
  await page.clock.fastForward(2000);
  assert.ok(await next.isDisabled());
});

test('Все оформления, размеры и ширины, включая очень короткую подпись', async t => {
  const page = await openStory(t, story, { reducedMotion: 'reduce' });
  const control = name => page.locator(`[name="${name}"]`);
  const button = page.getByRole('button', { name: 'Добавить', exact: true });
  assert.equal(await control('variant').count(), 1);
  assert.equal(await control('variant').inputValue(), 'Filled');
  assert.equal(await control('size').inputValue(), 'S');
  assert.equal(await control('width').inputValue(), 'content');
  for (const variant of variants) {
    await control('variant').selectOption(variant);
    for (const [size, data] of Object.entries(sizes)) {
      const type = read(data['label-text']);
      const line = type['line-height'];
      const height = Math.max(data.container['min-height'], line + 2 * read(data['vertical-space']));
      const down = read(data.pressed.container.shape);
      await control('size').selectOption(size);
      const metrics = await button.evaluate(el => {
        const s = getComputedStyle(el);
        const box = el.getBoundingClientRect();
        const icon = el.querySelector('.icon').getBoundingClientRect();
        const label = el.querySelector('.content span').getBoundingClientRect();
        return [box.height, icon.left - box.left, icon.top - box.top, label.left - icon.right,
          icon.width, parseFloat(s.borderRadius), parseFloat(s.borderWidth), parseFloat(s.fontSize)];
      });
      assert.deepEqual(metrics, [height, read(data['leading-space']), (height - line) / 2,
        read(data['icon-label-space']), read(data.icon.size), read(data.container.shape),
        variant === 'Outlined' ? data.outlined.outline.width : 0, type.size], variant + size);
      assert.equal(await settledRadius(page.locator('.snapshots [data-state="pressed"]')), down + 'px');
    }
    await control('width').selectOption('wide');
    assert.ok(await button.evaluate(el => {
      const area = el.parentElement;
      const s = getComputedStyle(area);
      const available = area.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight);
      const content = el.querySelector('.content').getBoundingClientRect();
      const box = el.getBoundingClientRect();
      return Math.abs(available - box.width) < 1 && Math.abs(content.x + content.width / 2 - box.x - box.width / 2) < 1;
    }));
    await control('width').selectOption('content');
  }
  await control('size').selectOption('XS');
  const short = page.getByRole('button', { name: 'Сохранить', exact: true });
  assert.ok(await short.evaluate(el => {
    const row = el.querySelector('.content');
    row.textContent = 'Я';
    return Math.abs(el.getBoundingClientRect().width - row.getBoundingClientRect().width - 24) < 1;
  }));
});

test('Цвета и тени всех вариантов в обеих темах, включая выбор по умолчанию', async t => {
  const page = await openStory(t, story);
  assert.equal(await page.locator('[name="tone"]').count(), 1);
  assert.equal(await page.locator('[name="tone"]').inputValue(), 'default');
  for (const theme of ['light', 'dark']) {
    await page.locator(`.scheme-picker [value="${theme}"]`).check();
    const c = key => color[key][theme];
    for (const variant of variants) {
      await page.selectOption('[name="variant"]', variant);
      for (const role of roles) {
        await page.selectOption('[name="tone"]', role);
        const id = [theme, variant, role].join(' ');
        const filled = variant === 'Filled';
        const elevated = variant === 'Elevated';
        const outlined = variant === 'Outlined';
        const tone = role === 'default' ? { Filled: 'primary', Tonal: 'secondary' }[variant] : role;
        const ink = c(!tone ? 'on-surface' : filled ? 'on-' + tone : 'on-' + tone + '-container');
        const base = c(filled ? tone : variant === 'Tonal' ? tone + '-container' :
          elevated ? 'surface-container-low' : 'surface');
        const states = await page.locator('.snapshots .action').evaluateAll(nodes => nodes.map(el => {
          const s = getComputedStyle(el);
          const canvas = document.createElement('canvas').getContext('2d');
          const paint = value => { canvas.fillStyle = value; canvas.fillRect(0, 0, 1, 1); };
          paint(getComputedStyle(el.closest('.action-stage')).backgroundColor);
          paint(s.backgroundColor);
          const [r, g, b] = canvas.getImageData(0, 0, 1, 1).data;
          return { state: el.dataset.state, ink: s.color, fill: [r, g, b],
            border: s.borderWidth === '0px' ? null : s.borderColor, shadow: s.boxShadow, focus: s.outlineStyle };
        }));
        assert.deepEqual(states.map(s => s.state), ['rest', 'hover', 'focus', 'pressed', 'loading', 'disabled']);
        for (const s of states) {
          const disabled = s.state === 'disabled';
          const alpha = { hover: opacity('hover'), pressed: opacity('pressed') }[s.state] || 0;
          const channels = hex => hex.slice(1).match(/../g).map(part => parseInt(part, 16));
          const layer = channels(filled ? '#000000' : ink);
          const bg = disabled ? channels(c('surface')) : channels(base);
          const translucent = outlined || variant === 'Text';
          const dim = (spec[variant.toLowerCase()].disabled.container.opacity ?? 0) / 100;
          const expected = bg.map((v, i) => disabled ?
            translucent ? v : v * (1 - dim) + channels(c('on-surface'))[i] * dim :
            v * (1 - alpha) + layer[i] * alpha);
          s.fill.forEach((v, i) => assert.ok(Math.abs(v - expected[i]) <= 1.5, id + ' ' + s.state));
          assert.equal(s.focus, s.state === 'focus' ? 'solid' : 'none');
          const shadow = !disabled && (elevated || (s.state === 'hover' && !translucent));
          assert.equal(s.shadow !== 'none', shadow, id + ' ' + s.state);
          if (disabled) continue;
          assert.equal(s.ink, rgb(ink), id);
          assert.equal(s.border, outlined ? rgb(c('outline')) : null, id);
          const fill = '#' + s.fill.map(v => v.toString(16).padStart(2, '0')).join('');
          assert.ok(contrast(ink, fill) >= 4.5, id + ' ' + s.state);
        }
      }
    }
  }
});

test('Касание должно начаться и закончиться внутри кнопки', async t => {
  for (const isMobile of [true, false]) {
    const page = await openStory(t, story, { hasTouch: true, isMobile, viewport: { width: 820, height: 1100 } });
    const button = page.getByRole('button', { name: 'Сохранить', exact: true });
    const output = page.locator('.action-info output');
    await button.evaluate(el => {
      const form = document.createElement('form');
      form.style.display = 'contents';
      form.dataset.clicks = form.dataset.submits = '0';
      form.addEventListener('click', () => { form.dataset.clicks++; });
      form.addEventListener('submit', event => {
        event.preventDefault();
        form.dataset.submits++;
      });
      el.before(form);
      form.append(el);
      el.type = 'submit';
    });
    const totals = () => button.evaluate(el => [+el.form.dataset.clicks, +el.form.dataset.submits]);
    const box = await button.boundingBox();
    const session = await page.context().newCDPSession(page);
    const y = box.y + box.height / 2;
    const touch = (type, x) => session.send('Input.dispatchTouchEvent', {
      type, touchPoints: x === undefined ? [] : [{ x, y }],
    });
    await touch('touchStart', box.x + 2);
    await touch('touchMove', box.x - 4);
    await touch('touchEnd');
    // Chromium может синтезировать click в начальной точке короткого перемещения.
    await page.waitForTimeout(350);
    assert.equal(await output.innerText(), 'Нажатий: 0');
    assert.deepEqual(await totals(), [0, 0]);
    // Браузер может перенаправить касание внешнего контура ближайшей кнопке.
    await page.locator('[name=icon-bounds]').focus();
    await page.keyboard.press('Tab');
    assert.ok(await button.evaluate(el => el.matches(':focus-visible')));
    const outside = Math.round(box.x) - 3;
    await touch('touchStart', outside);
    const pressed = await button.getAttribute('data-state');
    await touch('touchMove', box.x + 2);
    await touch('touchEnd');
    await page.waitForTimeout(350);
    assert.deepEqual(await totals(), [0, 0], 'Касание контура не активирует кнопку');
    assert.notEqual(pressed, 'pressed');
    assert.equal(await output.innerText(), 'Нажатий: 0');
    await button.focus();
    await page.keyboard.press('Enter');
    await button.tap();
    await page.waitForFunction(() => document.querySelector('.action-info output').value === 'Нажатий: 2',
      null, { timeout: 2000 });
    assert.deepEqual(await totals(), [2, 2]);
  }
});

test('Elevated · при нажатии и смене темы тень не попадает в зазор фокуса', async t => {
  const page = await openStory(t, story, { reducedMotion: 'reduce' });
  await page.selectOption('[name="variant"]', 'Elevated');
  const button = page.getByRole('button', { name: 'Сохранить', exact: true });
  await page.locator('[name="icon-bounds"]').focus();
  await page.keyboard.press('Tab');
  await button.hover();
  await page.keyboard.down('Space');
  for (const theme of ['light', 'dark']) {
    await page.locator('.button-guide > section').evaluate((el, name) => { el.dataset.scheme = name; }, theme);
    const box = await button.boundingBox();
    const image = PNG.sync.read(await page.screenshot());
    const at = delta => pixel(image, box.x + box.width / 2, Math.round(box.y + box.height) + delta);
    for (let i = 0; i < focusStart; i++) assert.equal(at(i), color.surface[theme]);
    assert.equal(at(focusStart), color.focus[theme]);
    for (const bg of [at(focusStart - 1), at(focusEnd)]) assert.ok(contrast(bg, at(focusStart)) >= 3);
  }
  await page.keyboard.up('Space');
});

test('Сравнение всех цветов и размеров сохраняет подписи при 200 %', async t => {
  const page = await openStory(t, story);
  await page.selectOption('[name="size"]', 'M');
  await page.selectOption('[name="tone"]', 'info');
  await page.locator('[name="text"][value="2"]').check();
  for (const width of [320, 800, 860, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    const data = await page.locator('.comparison .action').evaluateAll(nodes => nodes.map(button => {
      const row = button.querySelector('.content');
      const label = row.querySelector('span');
      return {
        ...button.dataset,
        fits: row.scrollWidth <= row.clientWidth + 1 &&
          label.offsetHeight <= Math.ceil(parseFloat(getComputedStyle(label).lineHeight)),
      };
    }));
    assert.equal(data.length, roles.length * variants.length + variants.length * 3);
    for (const sample of data) assert.ok(sample.fits, JSON.stringify({ width, ...sample }));
    const keys = new Set(data.map(s => [s.tone, s.compButton, s.size].join('/')));
    for (const v of variants) {
      for (const role of roles) assert.ok(keys.has(`${role}/${v}/M`));
      for (const size of ['XS', 'S', 'M']) assert.ok(keys.has(`info/${v}/${size}`));
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
});

// Для сравнения с вычисленным box-shadow браузер приводит тени из токенов к тому же формату.
async function shadowLevels(stage) {
  return stage.evaluate(el => {
    const probe = document.createElement('span');
    el.append(probe);
    const values = [1, 2].map(n => {
      probe.style.boxShadow = `var(--ds-sys-shadow-level${n})`;
      return getComputedStyle(probe).boxShadow;
    });
    probe.remove();
    return ['none', ...values];
  });
}

async function checkFocusedStates(page, button, { theme, bg, shadows, id }) {
  await page.mouse.move(1, 1);
  await page.locator('[name=icon-bounds]').focus();
  await page.keyboard.press('Tab');
  const box = await button.boundingBox();
  const clip = {
    x: Math.floor(box.x), y: Math.floor(box.y),
    width: Math.ceil(box.width), height: Math.ceil(box.height) + focusEnd + 3,
  };
  for (const [i, state] of ['покой', 'наведение', 'нажатие'].entries()) {
    if (i === 1) await button.hover();
    if (i === 2) await page.keyboard.down('Space');
    const label = id + ' · ' + state;
    const [ink, shadow] = await button.evaluate(el => {
      const style = getComputedStyle(el);
      return [style.color, style.boxShadow];
    });
    // Перед обоими слоями тени может стоять маска, защищающая зазор.
    assert.ok(shadow.endsWith(shadows[i]), label + ' · тень ' + shadow);
    const image = PNG.sync.read(await page.screenshot({ clip }));
    const fill = pixel(image, 6, box.height / 2);
    const hex = '#' + ink.match(/\d+/g).map(v => Number(v).toString(16).padStart(2, '0')).join('');
    assert.ok(contrast(hex, fill) >= 4.5, label + ' · подпись');
    const at = delta => pixel(image, box.width / 2, Math.round(box.y + box.height) - clip.y + delta);
    assert.equal(at(focusStart - 1), bg, label + ' · зазор');
    assert.equal(at(focusStart), color.focus[theme], label + ' · контур');
    for (const adjacent of [at(focusStart - 1), at(focusEnd)]) assert.ok(contrast(adjacent, at(focusStart)) >= 3, label);
  }
  await page.keyboard.up('Space');
}

test('Контраст и тени при фокусе, наведении и удержании пробела', async t => {
  const page = await openStory(t, story, { reducedMotion: 'reduce' });
  const button = page.getByRole('button', { name: 'Сохранить', exact: true });
  const stage = page.locator('.live');
  const surfaces = Object.keys(color).filter(key => key.startsWith('surface'));
  for (const theme of ['light', 'dark']) {
    await page.locator(`.scheme-picker [value="${theme}"]`).check();
    const [none, low, high] = await shadowLevels(stage);
    for (const variant of variants) {
      await page.selectOption('[name=variant]', variant);
      const elevated = variant === 'Elevated';
      const raised = variant === 'Filled' || variant === 'Tonal';
      const shadows = elevated ? [low, high, low] : [none, raised ? low : none, none];
      for (const surface of elevated ? surfaces : ['surface']) {
        const bg = color[surface][theme];
        await stage.evaluate((el, value) => el.style.setProperty('--stage-bg', value), bg);
        const all = ['surface', 'surface-dim', 'surface-container-highest'].includes(surface);
        for (const role of all ? roles : ['default']) {
          await page.selectOption('[name=tone]', role);
          const id = [theme, variant, surface, role].join(' ');
          await checkFocusedStates(page, button, { theme, bg, shadows, id });
        }
      }
    }
  }
});

test('Команда в форме, проверка ввода, отправка и перенос фокуса в диалог', async t => {
  const page = await openStory(t, story);
  const command = page.getByRole('button', { name: 'Добавить', exact: true });
  const submit = page.getByRole('button', { name: 'Отправить', exact: true });
  const output = page.locator('.action-info output');
  // Стенд экрана задаёт сценарий. Сами кнопки остаются из демонстрации.
  await page.locator('.live').evaluate(stage => {
    const form = document.createElement('form');
    const input = document.createElement('input');
    const dialog = document.createElement('dialog');
    dialog.innerHTML = '<button>Закрыть</button>';
    input.required = true;
    const [, command, submit] = stage.querySelectorAll('button');
    stage.append(form, dialog);
    form.append(input, command, submit);
    submit.type = 'submit';
    form.onsubmit = event => {
      event.preventDefault();
      dialog.showModal();
    };
  });
  await command.locator('.icon').click();
  await command.locator('.content span').click();
  await command.click({ position: { x: 4, y: 20 } });
  await page.keyboard.press('Space');
  await page.keyboard.press('Enter');
  assert.equal(await output.innerText(), 'Нажатий: 5');
  assert.ok(await command.evaluate(el => document.activeElement === el));
  await submit.click();
  assert.ok(await page.locator('dialog').isHidden());
  await page.locator('.live input').fill('Данные');
  await submit.click();
  assert.ok(await page.locator('dialog button').evaluate(el => document.activeElement === el));
  assert.equal(await output.innerText(), 'Нажатий: 7');
});

test('Иконка и слой следуют за локальной подписью, ролью и темой без пересборки', async t => {
  const page = await openStory(t, story);
  await page.selectOption('[name="variant"]', 'Outlined');
  const button = page.getByRole('button', { name: 'Добавить', exact: true });
  const ink = () => button.evaluate(el => [getComputedStyle(el).color, getComputedStyle(el.querySelector('.icon')).backgroundColor]);
  for (const theme of ['light', 'dark']) {
    await page.locator(`.scheme-picker [value="${theme}"]`).check();
    for (const role of ['warning', 'default', 'info']) {
      await page.selectOption('[name="tone"]', role);
      const expected = rgb(color[role === 'default' ? 'on-surface' : 'on-' + role + '-container'][theme]);
      assert.deepEqual(await ink(), [expected, expected]);
    }
  }
  const paint = () => button.evaluate(el => {
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.fillStyle = getComputedStyle(el).backgroundColor;
    ctx.fillRect(0, 0, 1, 1);
    return [...ctx.getImageData(0, 0, 1, 1).data];
  });
  await button.hover();
  const before = [await ink(), await paint(), (await button.boundingBox()).height];
  await button.evaluate(el => {
    el.style.setProperty('--label-text-color', '#204080');
    el.style.setProperty('--hovered-state-layer-opacity', '25%');
    el.style.setProperty('--ds-comp-button-small-container-min-height', '65px');
  });
  assert.deepEqual(await ink(), ['rgb(32, 64, 128)', 'rgb(32, 64, 128)']);
  assert.equal((await button.boundingBox()).height, 65);
  assert.deepEqual(await paint(), [32, 64, 128, 64]);
  await button.evaluate(el => {
    el.style.removeProperty('--label-text-color');
    el.style.removeProperty('--hovered-state-layer-opacity');
    el.style.removeProperty('--ds-comp-button-small-container-min-height');
  });
  assert.deepEqual([await ink(), await paint(), (await button.boundingBox()).height], before);

  await page.selectOption('[name=variant]', 'Filled');
  const filled = rgb(color['on-info'].dark);
  assert.deepEqual(await ink(), [filled, filled]);
  await page.emulateMedia({ colorScheme: 'light' });
  assert.deepEqual(await ink(), [filled, filled], 'Явная тема сохраняется');
  await page.locator('.button-guide > section').evaluate(el => delete el.dataset.scheme);
  const light = rgb(color['on-info'].light);
  assert.deepEqual(await ink(), [light, light]);
  await page.selectOption('[name=tone]', 'default');
  await page.selectOption('[name=variant]', 'Outlined');
  const normal = rgb(color['on-surface'].light);
  assert.deepEqual(await ink(), [normal, normal]);
});

test('Замена одной ссылки в копии tokens.json меняет только нужную роль Outlined', async t => {
  const folder = mkdtempSync(join(tmpdir(), 'button-role-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const input = join(folder, 'tokens.json');
  const output = join(folder, 'tokens.css');
  const data = structuredClone(tokens);
  data.ds.comp.button.outlined.role.warning['label-text'].color = '{ds.sys.color.on-info-container}';
  writeFileSync(input, JSON.stringify(data));
  execFileSync(process.execPath, ['web/build.js', input, output]);
  const page = await openStory(t, story, { colorScheme: 'light', reducedMotion: 'reduce' });
  const button = page.getByRole('button', { name: 'Добавить', exact: true });
  const colors = () => button.evaluate(el => [getComputedStyle(el).color, getComputedStyle(el.querySelector('.icon')).backgroundColor]);
  await page.route('**/tokens.json', route => route.fulfill({ json: data }));
  await page.reload();
  await page.selectOption('[name=variant]', 'Outlined');
  await page.selectOption('[name=tone]', 'warning');
  const original = rgb(color['on-warning-container'].light);
  assert.deepEqual(await colors(), [original, original], 'Замена одного JSON не влияет на образец');
  await page.route('**/tokens.css', route => route.fulfill({ path: output, contentType: 'text/css' }));
  await page.reload();
  for (const [variant, role, ink] of [
    ['Outlined', 'warning', 'on-info-container'], ['Outlined', 'primary', 'on-primary-container'],
    ['Text', 'warning', 'on-warning-container'], ['Outlined', 'default', 'on-surface'],
  ]) {
    await page.selectOption('[name=variant]', variant);
    await page.selectOption('[name=tone]', role);
    await page.mouse.move(1, 1);
    const expected = rgb(color[ink].light);
    assert.deepEqual(await colors(), [expected, expected]);
    await button.hover();
    for (const mode of ['hover', 'pressed']) {
      if (mode === 'pressed') await page.mouse.down();
      assert.deepEqual(await colors(), [expected, expected]);
      const paints = await button.evaluate((el, [ink, alpha]) => {
        const ctx = document.createElement('canvas').getContext('2d');
        return [getComputedStyle(el).backgroundColor, `color-mix(in srgb, transparent, ${ink} ${alpha}%)`].map(value => {
          ctx.clearRect(0, 0, 1, 1);
          ctx.fillStyle = value;
          ctx.fillRect(0, 0, 1, 1);
          return [...ctx.getImageData(0, 0, 1, 1).data];
        });
      }, [expected, state[mode]['state-layer-opacity']]);
      assert.deepEqual(paints[0], paints[1], [variant, role, mode].join(' '));
    }
    await page.mouse.up();
  }
});

test('07 · у нажатой кнопки сохраняется чистый зазор вдоль скруглений', async t => {
  const page = await openStory(t, story, { reducedMotion: 'reduce', colorScheme: 'light' });
  const button = page.getByRole('button', { name: 'Сохранить', exact: true });
  for (const variant of ['Outlined', 'Elevated']) {
    await page.selectOption('[name=variant]', variant);
    for (const [size, data] of Object.entries(sizes)) {
      await page.selectOption('[name=size]', size);
      await page.locator('[name=icon-bounds]').focus();
      await page.keyboard.press('Tab');
      await button.hover();
      await page.keyboard.down('Space');
      const box = await button.boundingBox();
      const image = PNG.sync.read(await page.screenshot());
      const radius = read(data.pressed.container.shape);
      assert.equal(await settledRadius(button), radius + 'px');
      // Первая строка снаружи прямого края, на полпути до центра скругления.
      // Округляем край до сетки снимка, чтобы не попасть в сглаженный край контура.
      const offset = Math.floor(radius / 2);
      for (const x of [Math.round(box.x) + offset, Math.round(box.x + box.width) - offset - 1]) {
        for (const y of [Math.round(box.y) - 1, Math.round(box.y + box.height)]) {
          assert.equal(pixel(image, x, y), color.surface.light, variant + ' ' + size);
        }
      }
      await page.keyboard.up('Space');
    }
  }
});

test('Кнопка S · кегль, строка и иконка меняются вместе, промежуток постоянен', async t => {
  const page = await openStory(t, story);
  const add = page.getByRole('button', { name: 'Добавить', exact: true });
  for (const [style, size, line] of [['label-large', 14, 20], ['title-medium', 16, 24]]) {
    if (style !== 'label-large') {
      const folder = mkdtempSync(join(tmpdir(), 'button-style-'));
      t.after(() => rmSync(folder, { recursive: true, force: true }));
      const data = structuredClone(tokens);
      data.ds.comp.button.small['label-text'] = `{ds.sys.typescale.${style}}`;
      const input = join(folder, 'tokens.json');
      const output = join(folder, 'tokens.css');
      writeFileSync(input, JSON.stringify(data));
      execFileSync(process.execPath, ['web/build.js', input, output]);
      await page.route('**/tokens.css', route => route.fulfill({ path: output, contentType: 'text/css' }));
      await page.route('**/tokens.json', route => route.fulfill({ json: data }));
      await page.reload();
    }
    for (const [root, local] of [[1, 1], [0.75, 1], [2, 1], [1, 0.75], [1, 2], [0.75, 2]]) {
      const actual = await add.evaluate((el, [root, local]) => {
        document.documentElement.style.fontSize = root * 100 + '%';
        el.style.setProperty('--text-scale', local);
        const text = getComputedStyle(el);
        const icon = getComputedStyle(el.querySelector('.icon'));
        const gap = getComputedStyle(el.querySelector('.content')).columnGap;
        return [text.fontSize, text.lineHeight, icon.width, icon.height, gap].map(parseFloat);
      }, [root, local]);
      const factor = root * local;
      assert.deepEqual(actual, [size * factor, line * factor, line * factor, line * factor, 8], `${style} · ${root} × ${local}`);
    }
  }
});
