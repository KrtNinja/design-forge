import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';
import { project, withBadge } from '../../tests/product.js';

let browser;
before(async () => { browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH }); });
after(async () => browser?.close());

async function sample(t, { path, read, run }, markup) {
  run('assemble', '.');
  execFileSync(process.execPath, ['web/build.js', path('tokens.json'), path('tokens.css')]);
  const page = await browser.newPage({ colorScheme: 'light' });
  t.after(() => page.close());
  await page.setContent(`<style>${read('tokens.css')}</style>${markup}`);
  return page;
}

for (const prefix of ['ds', 'alpha']) {
  test(`${prefix} · роль, тема, вложенная метка и локальная правка в отдельном проекте`, async t => {
    const app = withBadge(t);
    if (prefix !== 'ds') app.write('.designconfig.json', { prefix });
    // Разные ссылки с одинаковыми цветами должны по-прежнему меняться независимо.
    app.write('tokens/local.json', { signal: {
      ink2: { $type: 'color', $value: { light: '{signal.blue.light}', dark: '{signal.blue.same}' } },
      blue: { same: '#17314A' },
    } });
    const page = await sample(t, app, `
      <style>
        span {
          color: var(--${prefix}-comp-badge-color);
          background: var(--${prefix}-comp-badge-warning);
          border: 1px solid var(--${prefix}-signal-ink2);
          display: block;
          width: var(--${prefix}-comp-badge-icon);
        }
      </style>
      <main data-comp-button="Outlined">
        <span></span>
        <section><span></span><span data-comp-badge></span><span data-comp-button=""></span></section>
      </main>
      <span data-comp-badge></span>`);
    const normal = 'rgb(0, 0, 0)';
    const light = 'rgb(23, 49, 74)';
    const dark = 'rgb(36, 51, 85)';
    const edit = 'rgb(255, 0, 0)';
    const attr = (selector, name, value) => page.locator(selector).evaluate((el, [name, value]) => {
      if (value) el.setAttribute(name, value);
      else el.removeAttribute(name);
    }, [name, value]);
    async function check(outer, inner, role, nestedRole, border = light, nestedBorder = light, outsideRole = light) {
      const actual = await page.locator('span').evaluateAll(nodes => nodes.map(node => {
        const style = getComputedStyle(node);
        return [style.color, style.backgroundColor, style.borderTopColor, style.width];
      }));
      assert.deepEqual(actual, [
        [outer, role, border, '23px'], [inner, nestedRole, nestedBorder, '23px'],
        [normal, nestedRole, nestedBorder, '23px'], [normal, nestedRole, nestedBorder, '23px'],
        [normal, outsideRole, border, '23px'],
      ]);
    }
    await check(normal, normal, light, light);
    await attr('main', 'data-tone', 'warning');
    await check(light, light, light, light);
    await attr('section', 'data-scheme', 'dark');
    await check(light, dark, light, dark);
    await attr('main', 'data-comp-button', 'filled');
    await check(normal, normal, light, dark);
    await attr('main', 'data-comp-button', 'outlined');
    await attr('main', 'data-scheme', 'dark');
    await attr('section', 'data-scheme');
    await check(dark, dark, dark, dark);
    await attr('main', 'data-tone');
    await check(normal, normal, dark, dark);
    await attr('main', 'data-scheme');
    await attr('main', 'data-tone', 'warning');
    await check(light, light, light, light);
    for (const selector of ['html', 'main']) {
      const key = `--${prefix}-signal-blue-light`;
      await page.locator(selector).evaluate((el, key) => el.style.setProperty(key, 'red'), key);
      const outside = selector === 'html' ? edit : light;
      const actual = await page.locator('span').evaluateAll(nodes => nodes.map(node => {
        const s = getComputedStyle(node);
        return [s.color, s.borderTopColor];
      }));
      assert.deepEqual(actual, [[edit, edit], [edit, edit], [normal, edit], [normal, edit], [normal, outside]]);
      await page.locator(selector).evaluate((el, key) => el.style.removeProperty(key), key);
      await check(light, light, light, light);
    }
    await page.emulateMedia({ colorScheme: 'dark' });
    await check(dark, dark, dark, dark, light, light, dark);
  });
}

test('Прямые значения, стиль и связанные поля заменяются вместе. Даже корень может быть компонентом', async t => {
  const app = project(t);
  const style = (size, line, weight) => ({
    $type: 'typography', $value: { size, 'line-height': line, weight, tracking: size / 10 },
  });
  app.write('tokens/custom.json', { comp: { panel: { soft: {
    ink: { $type: 'color', $value: '#123456' }, text: style(16, 20, 400), copy: '{comp.panel.soft.ink}',
    label: '{comp.panel.soft.text}', icon: '{comp.panel.soft.label.line-height}',
    role: { active: { ink: { $type: 'color', $value: '#654321' }, text: style(20, 32, 600) } },
  } } } });
  const page = await sample(t, app, `<style>
    span, div {
      color: var(--ds-comp-panel-soft-copy);
      font-size: var(--ds-comp-panel-soft-label-size);
      font-weight: var(--ds-comp-panel-soft-label-weight);
      line-height: var(--ds-comp-panel-soft-label-line-height);
      letter-spacing: var(--ds-comp-panel-soft-label-tracking);
      height: var(--ds-comp-panel-soft-icon);
    }
  </style><span></span><div data-comp-panel="soft"></div>`);
  const normal = ['rgb(18, 52, 86)', '16px', '400', '20px', '1.6px', '20px'];
  const active = ['rgb(101, 67, 33)', '20px', '600', '32px', '2px', '32px'];
  const check = async (parent, child) => assert.deepEqual(await page.locator('span, div').evaluateAll(nodes => nodes.map(el => {
    const s = getComputedStyle(el);
    return [s.color, s.fontSize, s.fontWeight, s.lineHeight, s.letterSpacing, s.height];
  })), [parent, child]);
  await page.evaluate(() => document.documentElement.dataset.compPanel = 'soft');
  await check(normal, normal);
  await page.evaluate(() => document.documentElement.dataset.tone = 'active');
  await check(active, normal);
  await page.evaluate(() => delete document.documentElement.dataset.tone);
  await check(normal, normal);
  await page.evaluate(() => document.documentElement.style.setProperty('--ds-comp-panel-soft-ink', 'red'));
  const edited = ['rgb(255, 0, 0)', ...normal.slice(1)];
  await check(edited, edited);
  await page.locator('div').evaluate(el => el.dataset.tone = 'active');
  await check(edited, active);
  await page.locator('div').evaluate(el => delete el.dataset.tone);
  await check(edited, edited);
});
