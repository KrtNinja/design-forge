import assert from 'node:assert/strict';
import test from 'node:test';
import { PNG } from 'pngjs';
import { contrast } from '../../core/foundations/colors/scripts/color-contrast.js';
import { checkBorder, focusStart, focusEnd } from './button-border.js';
import { openStory, pixel } from './browser.js';

const story = 'компоненты-кнопка--button';

// Только целевое утверждение получает именно этот объект ошибки.
// Сбой загрузки или другого утверждения передаём тесту без изменений.
async function expectDefect(name, run) {
  const expected = new Error(name);
  try {
    await run(expected);
  } catch (error) {
    if (error === expected) return;
    throw error;
  }
  assert.fail('Тест пропустил ошибку ' + name);
}

async function sample(t, verify, reason, { change, beforeOpen } = {}) {
  const page = await openStory(t, story, { reducedMotion: 'reduce', colorScheme: 'light' }, beforeOpen);
  const button = page.getByRole('button', { name: 'Добавить', exact: true });
  if (change) await button.evaluate(change);
  await verify(page, button, reason);
}

function sensitivity(name, change, verify) {
  test(name, async t => {
    await sample(t, verify, name);
    await expectDefect(name, reason => sample(t, verify, reason, { change }));
    await sample(t, verify, name);
  });
}

const scale = '05 · иконка должна расти с текстом';

async function checkScale(page, button, reason) {
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  const icon = await button.locator('.icon').boundingBox();
  const line = await button.evaluate(el => parseFloat(getComputedStyle(el).lineHeight));
  assert.deepEqual([icon.width, icon.height], [line, line], reason);
}

sensitivity(scale, el => {
  const icon = el.querySelector('.icon');
  icon.style.width = icon.style.height = getComputedStyle(icon).width;
}, checkScale);

test('05 · ошибка загрузки страницы не считается ошибкой размера иконки', async t => {
  const beforeOpen = page => page.route('**/iframe.html?*', route => route.fulfill({ status: 404, body: 'Not Found' }));
  await sample(t, checkScale, scale);
  await assert.rejects(
    () => expectDefect(scale, reason => sample(t, checkScale, reason, { beforeOpen })),
    { code: 'ERR_ASSERTION', actual: 404, expected: 200 },
  );
  await sample(t, checkScale, scale);
});

async function focusViaTab(page) {
  await page.getByRole('button', { name: 'Сохранить', exact: true }).focus();
  await page.keyboard.press('Tab');
}

sensitivity('07 · при нажатии Elevated возвращается тень уровня 1', el => {
  el.addEventListener('keydown', () => { el.style.boxShadow = 'var(--focus-mask), var(--ds-sys-shadow-level2)'; });
}, async (page, button, reason) => {
  await page.selectOption('[name=variant]', 'Elevated');
  await focusViaTab(page);
  const shadow = () => button.evaluate(el => getComputedStyle(el).boxShadow);
  const rest = await shadow();
  assert.notEqual(rest, 'none');
  await button.hover();
  assert.notEqual(await shadow(), rest);
  await page.keyboard.down('Space');
  assert.equal(await shadow(), rest, reason);
  await page.keyboard.up('Space');
});

for (const touch of [false, true]) {
  const name = touch ? '09 · отмена касания' : '08 · отмена нажатия мышью';
  sensitivity(name + ' после Tab не отправляет форму', el => {
    window.addEventListener('pointerup', () => {
      if (el !== document.activeElement) el.form.requestSubmit(el);
    }, { once: true });
  }, async (page, button, reason) => {
    await button.evaluate(el => {
      const form = document.createElement('form');
      form.style.display = 'contents';
      form.dataset.sent = '0';
      form.onsubmit = event => { event.preventDefault(); form.dataset.sent++; };
      el.before(form);
      form.append(el);
      el.type = 'submit';
    });
    const submissions = () => button.evaluate(el => Number(el.form.dataset.sent));
    await focusViaTab(page);
    assert.equal(await button.evaluate(el => el === document.activeElement), true);
    const box = await button.boundingBox();
    const x = box.x + box.width, y = box.y + box.height / 2;
    const session = touch && await page.context().newCDPSession(page);
    if (touch) {
      await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x - 2, y }] });
    } else {
      await button.hover();
      await page.mouse.down();
    }
    await page.keyboard.press('Tab');
    assert.equal(await button.evaluate(el => el === document.activeElement), false);
    if (touch) {
      await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + 2, y }] });
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await page.waitForTimeout(350);
    } else {
      await page.mouse.move(x + 4, y);
      await page.mouse.up();
    }
    assert.equal(await submissions(), 0, reason);
    assert.equal(await page.locator('.action-info output').innerText(), 'Нажатий: 0');
    await button.click();
    assert.equal(await submissions(), 1);
    assert.equal(await page.locator('.action-info output').innerText(), 'Нажатий: 1');
  });
}

sensitivity('09 · мышь возвращает наведение внутри кнопки после касания', el => {
  el.onpointermove = null;
}, async (page, button, reason) => {
  const box = await button.boundingBox();
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  const fill = () => button.evaluate(el => getComputedStyle(el).backgroundColor);
  const rest = await fill();
  await button.hover();
  const hover = await fill();
  assert.notEqual(rest, hover);
  const session = await page.context().newCDPSession(page);
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(350);
  assert.equal(await fill(), rest);
  await page.mouse.move(x + 4, y);
  assert.equal(await fill(), hover, reason);
});

sensitivity('10 · недоступная Text теряет цвет warning', el => {
  el.style.color = 'var(--ds-sys-color-on-warning-container)';
}, async (page, button, reason) => {
  await page.selectOption('[name=variant]', 'Text');
  await page.selectOption('[name=tone]', 'warning');
  const [ink, icon, expected] = await button.evaluate(el => {
    el.disabled = true;
    const reference = document.createElement('span');
    reference.style.color = 'color-mix(in srgb, var(--ds-sys-color-on-surface) var(--ds-sys-state-disabled-state-layer-opacity), transparent)';
    el.after(reference);
    const color = getComputedStyle(reference).color;
    reference.remove();
    return [getComputedStyle(el).color, getComputedStyle(el.querySelector('.icon')).backgroundColor, color];
  });
  assert.deepEqual([ink, icon], [expected, expected], reason);
});

sensitivity('14 · контур фокуса виден с обеих сторон на фоне с тенью', el => {
  el.style.outlineColor = 'transparent';
}, async (page, button, reason) => {
  await page.selectOption('[name=variant]', 'Elevated');
  await page.locator('.live').evaluate(el => el.style.setProperty('--stage-bg', 'var(--ds-sys-color-surface-dim)'));
  await focusViaTab(page);
  await button.hover();
  const box = await button.boundingBox();
  const image = PNG.sync.read(await page.screenshot());
  const at = delta => pixel(image, box.x + box.width / 2, Math.round(box.y + box.height) + delta);
  for (const bg of [at(focusStart - 1), at(focusEnd)]) assert.ok(contrast(at(focusStart), bg) >= 3, reason);
});

sensitivity('15 · в принудительных цветах виден рисунок иконки', el => {
  el.querySelector('.icon').style.visibility = 'hidden';
}, async (page, button, reason) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await focusViaTab(page);
  const box = await button.locator('.icon').boundingBox();
  const image = PNG.sync.read(await page.screenshot());
  const colors = new Set();
  for (let y = 1; y < box.height - 1; y++) {
    for (let x = 1; x < box.width - 1; x++) colors.add(pixel(image, box.x + x, box.y + y));
  }
  assert.ok(colors.size > 1, reason);
});

sensitivity('17 · индикатор загрузки виден в принудительных цветах', el => {
  const style = document.createElement('style');
  style.textContent = '.button-guide .live .action::after { visibility: hidden; }';
  el.append(style);
}, async (page, button, reason) => {
  await page.emulateMedia({ forcedColors: 'active' });
  const { width } = await button.locator('.icon').boundingBox();
  await page.locator('[name=loading][value=always]').check();
  const box = await button.boundingBox();
  const image = PNG.sync.read(await page.screenshot());
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  // При ограничении движения разрыв кольца вверху. Сравниваем нижнюю дугу с центром.
  assert.ok(contrast(pixel(image, x, y + width / 2 - 1), pixel(image, x, y)) >= 3, reason);
});

// Перекрываем одну сторону, сохраняя настоящую рамку, рисунок и контур.
function coverEdge(el) {
  el.addEventListener('focus', () => {
    const cover = document.createElement('span');
    const forced = matchMedia('(forced-colors: active)').matches;
    el.style.position = 'relative';
    cover.style.cssText = 'position: absolute; pointer-events: none; forced-color-adjust: none;';
    cover.style.cssText += forced
      ? 'right: -1px; top: 25%; width: 1px; height: 50%; background: Canvas;'
      : 'top: -1px; left: 25%; height: 1px; width: 50%; background: var(--stage-bg);';
    el.append(cover);
  }, { once: true });
}

for (const [name, variant, forcedColors] of [
  ['07 · видна рамка Outlined в фокусе', 'Outlined', 'none'],
  ['15 · видна рамка в принудительных цветах', 'Text', 'active'],
]) {
  sensitivity(name, coverEdge, async (page, button, reason) => {
    await page.selectOption('[name=variant]', variant);
    await page.emulateMedia({ forcedColors });
    const box = await button.boundingBox();
    checkBorder(PNG.sync.read(await page.screenshot()), box, false);
    await focusViaTab(page);
    assert.ok(await button.evaluate(el => el.matches(':focus-visible')));
    assert.deepEqual(await button.boundingBox(), box);
    checkBorder(PNG.sync.read(await page.screenshot()), box, true, reason);
  });
}
