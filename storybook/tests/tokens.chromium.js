import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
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
        .night { color-scheme: dark; }
        main {
          --button-label: var(--${prefix}-comp-button-outlined-label-text-color);
          --button-icon: var(--button-label);
          --caption: var(--button-icon);
          --badge-color: var(--caption);
        }
        .outlined.warning { --button-label: var(--${prefix}-comp-button-outlined-role-warning-label-text-color); }
        .filled.warning { --button-label: var(--${prefix}-comp-button-filled-role-warning-label-text-color); }
        .badge, .sibling { --badge-color: var(--${prefix}-comp-badge-color); }
        span {
          color: var(--badge-color);
          background: var(--${prefix}-comp-badge-warning);
          border: 1px solid var(--${prefix}-signal-ink2);
          display: block;
          width: var(--${prefix}-comp-badge-icon);
        }
      </style>
      <main class="outlined">
        <span></span>
        <section><span></span><span class="badge"></span><span class="sibling"></span></section>
      </main>
      <span class="badge"></span>`);
    const normal = 'rgb(0, 0, 0)';
    const light = 'rgb(23, 49, 74)';
    const dark = 'rgb(36, 51, 85)';
    const edit = 'rgb(255, 0, 0)';
    const select = (selector, classes) => page.locator(selector).evaluate((el, name) => el.className = name, classes);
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
    await select('main', 'outlined warning');
    await check(light, light, light, light);
    await select('section', 'night');
    await check(light, dark, light, dark);
    await select('main', 'filled warning');
    await check(normal, normal, light, dark);
    await select('main', 'outlined warning night');
    await select('section', '');
    await check(dark, dark, dark, dark);
    await select('main', 'outlined night');
    await check(normal, normal, dark, dark);
    await select('main', 'outlined warning');
    await check(light, light, light, light);
    for (const [selector, key] of [['html', `--${prefix}-signal-blue-light`], ['main', '--button-label']]) {
      await page.locator(selector).evaluate((el, key) => el.style.setProperty(key, 'red'), key);
      if (selector === 'html') await check(edit, edit, edit, edit, edit, edit, edit);
      else await check(edit, edit, light, light);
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
    .panel {
      --ink: var(--ds-comp-panel-soft-copy);
      --size: var(--ds-comp-panel-soft-label-size);
      --weight: var(--ds-comp-panel-soft-label-weight);
      --line: var(--ds-comp-panel-soft-label-line-height);
      --tracking: var(--ds-comp-panel-soft-label-tracking);
      --height: var(--ds-comp-panel-soft-icon);
    }
    .panel.active {
      --ink: var(--ds-comp-panel-soft-role-active-ink);
      --size: var(--ds-comp-panel-soft-role-active-text-size);
      --weight: var(--ds-comp-panel-soft-role-active-text-weight);
      --line: var(--ds-comp-panel-soft-role-active-text-line-height);
      --tracking: var(--ds-comp-panel-soft-role-active-text-tracking);
      --height: var(--ds-comp-panel-soft-role-active-text-line-height-length);
    }
    span, div {
      color: var(--ink);
      font-size: var(--size);
      font-weight: var(--weight);
      line-height: var(--line);
      letter-spacing: var(--tracking);
      height: var(--height);
    }
  </style><span></span><div class="panel"></div>`);
  const normal = ['rgb(18, 52, 86)', '16px', '400', '20px', '1.6px', '20px'];
  const active = ['rgb(101, 67, 33)', '20px', '600', '32px', '2px', '32px'];
  const check = async (parent, child) => assert.deepEqual(await page.locator('span, div').evaluateAll(nodes => nodes.map(el => {
    const s = getComputedStyle(el);
    return [s.color, s.fontSize, s.fontWeight, s.lineHeight, s.letterSpacing, s.height];
  })), [parent, child]);
  await page.evaluate(() => document.documentElement.className = 'panel');
  await check(normal, normal);
  await page.evaluate(() => document.documentElement.classList.add('active'));
  await check(active, normal);
  await page.evaluate(() => document.documentElement.classList.remove('active'));
  await check(normal, normal);
  await page.evaluate(() => document.documentElement.style.setProperty('--ds-comp-panel-soft-ink', 'red'));
  const edited = ['rgb(255, 0, 0)', ...normal.slice(1)];
  await check(edited, edited);
  await page.locator('div').evaluate(el => el.classList.add('active'));
  await check(edited, active);
  await page.locator('div').evaluate(el => el.classList.remove('active'));
  await check(edited, edited);
});

test('Кнопка из руководства с собственными селекторами, темами, шрифтом и ролями продукта', async t => {
  const guide = readFileSync('web/README.md', 'utf8');
  const themes = guide.split('## Выбор темы')[1].split('```css')[1].split('```')[0];
  const example = guide.split('## Переменные компонентов')[1].split('```html')[1].split('```')[0];
  assert.doesNotMatch(themes + example, /\bdata-(?:comp-button|tone|scheme)\b/);
  const app = withBadge(t);
  const colors = JSON.parse(app.read('foundations/colors.json'));
  colors.palette.themes.dark.outline = '#333333';
  app.write('foundations/colors.json', colors);
  app.write('foundations/spacing.json', { space100: 8 });
  app.run('generate', '.');
  const file = 'tokens/comp/button.json';
  const data = JSON.parse(app.read(file));
  for (const [style, size, line] of [['label-medium', 14, 20], ['label-large', 17, 23]]) {
    data.comp.button.small['label-text'] = `{sys.typescale.${style}}`;
    app.write(file, data);
    const page = await sample(t, app, `<style>${themes}</style><main><section>${example}</section></main>`);
    const button = page.locator('button');
    for (const [root, local] of [[1, 1], [0.75, 1], [2, 1], [1, 0.75], [1, 2], [0.75, 2]]) {
      const actual = await button.evaluate((el, [root, local]) => {
        document.documentElement.style.fontSize = root * 100 + '%';
        el.style.setProperty('--scale', local);
        const text = getComputedStyle(el);
        const icon = getComputedStyle(el.querySelector('svg'));
        return [text.fontSize, text.lineHeight, icon.width, icon.height, text.columnGap].map(parseFloat);
      }, [root, local]);
      const factor = root * local;
      assert.deepEqual(actual, [size * factor, line * factor, line * factor, line * factor, 8]);
    }
    const check = async (ink, border) => {
      const actual = await button.evaluate(el => {
        const s = getComputedStyle(el);
        return [s.color, getComputedStyle(el.querySelector('svg')).stroke, s.borderColor];
      });
      assert.deepEqual(actual, [ink, ink, border]);
    };
    const light = 'rgb(23, 49, 74)';
    const dark = 'rgb(36, 51, 85)';
    const black = 'rgb(0, 0, 0)';
    const gray = 'rgb(51, 51, 51)';
    await check(light, black);
    await page.emulateMedia({ colorScheme: 'dark' });
    await check(dark, gray);
    await page.locator('main').evaluate(el => el.className = 'day');
    await check(light, black);
    await page.locator('section').evaluate(el => el.className = 'night');
    await check(dark, gray);
    await button.hover();
    const { state } = JSON.parse(app.read('tokens.json')).ds.sys;
    for (const mode of ['hover', 'pressed']) {
      if (mode === 'pressed') await page.mouse.down();
      const [paint, reference] = await button.evaluate((el, [ink, opacity]) => {
        const probe = document.createElement('span');
        probe.style.background = `color-mix(in srgb, ${ink} ${opacity}%, transparent)`;
        el.append(probe);
        const expected = getComputedStyle(probe).backgroundColor;
        probe.remove();
        return [getComputedStyle(el).backgroundColor, expected];
      }, [dark, state[mode]['state-layer-opacity']]);
      assert.equal(paint, reference);
      await check(dark, gray);
    }
    await page.mouse.up();
    await button.evaluate(el => el.classList.remove('warning'));
    await check(black, gray);
    await page.locator('section').evaluate(el => el.className = '');
    await check(black, black);
  }
});

test('Единственная тема постоянна, без тематических цветов остаётся схема приложения', async t => {
  const app = project(t);
  for (const theme of ['light', 'dark', null]) {
    const ink = theme ? { $value: { [theme]: '#123456' } } : '#123456';
    app.write('tokens/local.json', { signal: { $type: 'color', ink } });
    const page = await sample(t, app, '<style>html { color-scheme: dark; color: var(--ds-signal-ink); }</style>');
    for (const colorScheme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme });
      const actual = await page.locator('html').evaluate(el => {
        const s = getComputedStyle(el);
        return [s.colorScheme, s.color];
      });
      assert.deepEqual(actual, [theme ?? 'dark', 'rgb(18, 52, 86)']);
    }
  }
});
