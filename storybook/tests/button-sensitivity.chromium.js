import assert from 'node:assert/strict';
import test from 'node:test';
import { PNG } from 'pngjs';
import { contrast } from '../../core/foundations/colors/scripts/color-contrast.js';
import { openStory, pixel } from './browser.js';

const story = 'компоненты-кнопка--button';

// В каждом прогоне новая страница. Изменяем только живой образец, ожидания остаются прежними.
function sensitivity(name, introduce, verify) {
  test(name, async t => {
    async function run(change) {
      const page = await openStory(t, story, { reducedMotion: 'reduce', colorScheme: 'light' });
      const button = page.getByRole('button', { name: 'Добавить', exact: true });
      if (change) await button.evaluate(change);
      await verify(page, button, name);
    }
    await run();
    await assert.rejects(
      () => run(introduce),
      error => error.code === 'ERR_ASSERTION' && error.message.startsWith(name),
      'Тест пропустил ошибку или остановился по другой причине',
    );
    await run();
  });
}

sensitivity('05 · иконка должна расти с текстом', el => {
  const icon = el.querySelector('.icon');
  icon.style.width = icon.style.height = getComputedStyle(icon).width;
}, async (page, button, reason) => {
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  const icon = await button.locator('.icon').boundingBox();
  const line = await button.evaluate(el => parseFloat(getComputedStyle(el).lineHeight));
  assert.deepEqual([icon.width, icon.height], [line, line], reason);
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
    reference.style.color = 'color-mix(in srgb, var(--ds-sys-color-on-surface) 38%, transparent)';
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
  for (const bg of [at(1), at(4)]) assert.ok(contrast(at(2), bg) >= 3, reason);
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
