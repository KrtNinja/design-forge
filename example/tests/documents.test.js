import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { sep } from 'node:path';
import test from 'node:test';
import { createServer } from 'vite';
import storybook from '../../.storybook/main.js';
import { shadowCSS, textStyle } from '../storybook/web.js';

const files = readdirSync('example/storybook');
const preview = new URL('https://example.org/pr/1/');

function dataLinks(html) {
  return [...html.matchAll(/href="(\.[^"]+)"/g)]
    .map(([, href]) => new URL(href, preview).pathname)
    .filter(path => /\.(?:json|md)$/.test(path));
}

function checkSystemName(text, source) {
  // Технические имена вроде strict-color-match сохраняем.
  const match = text.match(/(?<![\w-])(?:strict|srtict)(?![\w-])/i);
  if (match) assert.fail(`Уберите «${match[0]}» из текста в ${source}`);
}

test('В пользовательской документации нет названия дизайн-системы', () => {
  for (const dir of ['docs', 'core', 'example/design', 'example/config']) {
    for (const file of readdirSync(dir, { recursive: true })) {
      const path = dir + '/' + file;
      if (path === 'docs/product-requirements.md' || !/\.(md|json)$/.test(file)) continue;
      checkSystemName(readFileSync(path, 'utf8'), path);
    }
  }
});

test('Код ядра и Storybook не содержит копий цветов и встроенных при сборке данных', () => {
  const modules = readdirSync('core', { recursive: true }).filter(file => file.endsWith('.js'));
  for (const file of [...modules.map(f => 'core/' + f), ...files.map(f => 'example/storybook/' + f)]) {
    const source = readFileSync(file, 'utf8');
    assert.doesNotMatch(source, /#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})\b/i, file);
    // Разрешаем относительные ссылки между страницами в таблице переходов.
    assert.doesNotMatch(source, /['"]\.{1,2}\/[^'"]+\.(?:md(?!['"]\s*:)|json)/, file);
  }
});

test('Каждая страница читает опубликованные документы и повторяемо строит пример', async t => {
  const vite = await createServer({ server: { middlewareMode: true, hmr: false, watch: null } });
  t.after(() => vite.close());

  const published = new Set(storybook.staticDirs.flatMap(({ from, to }) =>
    readdirSync('.storybook/' + from, { recursive: true }).map(file => `/pr/1${to}/${file.replaceAll(sep, '/')}`)));
  const changes = new Map();
  const requests = new Set();
  t.mock.method(globalThis, 'fetch', async (path, options) => {
    requests.add(path);
    assert.match(path, /^\.\/(?:core|example\/(?:design|config))\/(?:[\w-]+\/)*[\w-]+(?:\.rules)?\.(md|json)$/);
    assert.equal(options.cache, 'no-store');
    assert.ok(published.has(new URL(path, preview).pathname), path);
    return new Response(changes.get(path) ?? readFileSync(path));
  });

  async function render(story) {
    const loaded = await story.loaders[0]();
    return story.render({}, { loaded });
  }

  const stories = {};
  for (const file of files.filter(name => name.endsWith('.stories.js'))) {
    const module = await vite.ssrLoadModule('/example/storybook/' + file);
    for (const [name, story] of Object.entries(module)) {
      if (name === 'default') continue;
      stories[name] = story;
      const result = await render(story);
      for (const link of dataLinks(result)) assert.ok(published.has(link), link);
      checkSystemName(`${module.default.title} ${story.name} ${result}`, `${file} (${name})`);
      assert.equal(await render(story), result, file);
      assert.doesNotMatch(result, /<!--\s*(?:demo|rule):|undefined|NaN|(?<![\w-])(?:roleNames|contrast|type)\.[\w-]+\b/, file);
      assert.doesNotMatch(result, /(?:\b|\d)U\b/, file);
      const declarations = new Set([...result.matchAll(/--([\w-]+)\s*:/g)].map(m => m[1]));
      for (const [, id] of result.matchAll(/var\(--([\w-]+)\)/g)) {
        assert.ok(declarations.has(id), `В ${file} нет значения --${id}`);
      }
    }
  }

  await t.test('Страница открывается даже при неверной кодировке фрагмента адреса', async t => {
    const icons = await render(stories.Icons);
    t.after(() => { delete globalThis.location; });
    for (const hash of ['#100%', '#%D0', '#%ZZ']) {
      globalThis.location = new URL(hash, preview);
      assert.equal(await render(stories.Icons), icons);
    }
  });

  // Меняем ответы сервера, сохраняя загруженные модули Storybook.
  function change(file, update) {
    const path = './' + file;
    const value = JSON.parse(readFileSync(path));
    update(value);
    changes.set(path, JSON.stringify(value));
  }

  // Карточки и вводная фраза используют одни и те же опубликованные заголовки.
  const overview = await render(stories.Overview);
  const titles = [...overview.matchAll(/<h2>([^<]+)<\/h2>/g)].map(([, title]) => title.toLowerCase());
  assert.equal(titles.length, 6);
  const intro = overview.match(/<header>[^]*?<p>([^<]+)<\/p>/)[1];
  assert.ok(intro.toLowerCase().startsWith(new Intl.ListFormat('ru').format(titles)));
  assert.ok(requests.has('./example/config/web.json'));

  // Ссылки открывают раздел в текущей сборке, включая версию из PR.
  const { markdownPage, referencePage } = await vite.ssrLoadModule('/example/storybook/markdown-page.js');
  const depthPage = await render(stories.Elevation);
  const links = [...depthPage.matchAll(/href="([^"]+&reference=[^"]+)"/g)];
  assert.ok(links.length);
  for (const [, href] of links) {
    const url = new URL(href, preview);
    assert.equal(url.pathname, '/pr/1/iframe.html');
    const pagePath = referencePage(url.search);
    assert.ok(published.has('/pr/1/' + pagePath));
    const page = markdownPage({ pagePath, content: readFileSync(pagePath, 'utf8') }, {});
    if (url.hash) assert.ok(page.includes(`id="${decodeURIComponent(url.hash.slice(1))}"`), href);
  }
  assert.equal(referencePage('?reference=../private.md'), null);

  // Оба варианта шкалы и пример зависят от опубликованных документов.
  const typePath = './core/typography/typography.md';
  const source = readFileSync(typePath, 'utf8');
  changes.set(typePath, [
    '\n<!-- Комментарий редактора -->\n\n# Виды текста\n\nТестовая вводная.\n\n',
    '## Перенос\n\n[К шкале](#размеры-текста)\n\n<!-- demo:screen -->\n\n',
    '## Размеры текста\n\n[Роли](typography-roles.json) и [правила](typography.rules.json)\n\n<!-- demo:scale -->\n',
  ].join(''));
  const reordered = await render(stories.Screen);
  assert.match(reordered, /<h1>Виды текста<\/h1>[\s\S]*<h2>Перенос<\/h2>[\s\S]*type-screen"[\s\S]*<h2 id="размеры-текста">Размеры текста<\/h2>/);
  assert.ok(reordered.includes(`<a href="${encodeURI('#размеры-текста')}" target="_self">К шкале</a>`));
  assert.deepEqual(dataLinks(reordered), [
    '/pr/1/core/typography/typography-roles.json', '/pr/1/core/typography/typography.rules.json',
    '/pr/1/example/design/typography.json',
  ]);
  assert.match(await render(stories.Overview), /<h2>Виды текста<\/h2>\s*<p>Тестовая вводная\.<\/p>/);
  assert.match(await render(stories.Overview), /<header>[^]*?<p>[^<]*виды текста/);
  changes.set(typePath, source.replace('<!-- demo:screen -->', ''));
  assert.doesNotMatch(await render(stories.Screen), /<div class="type-screen"/);
  changes.clear();

  const tokens = JSON.parse(readFileSync('example/design/typography.json'));
  for (const [, id] of source.matchAll(/`(ds\.[^`]+)`/g)) assert.ok(tokens[id], id);
  const screen = await render(stories.Screen);
  for (const [, target] of screen.matchAll(/href="#([^"]+)"/g)) {
    assert.ok(screen.includes(`id="${decodeURIComponent(target)}"`), target);
  }
  for (const [id, style] of Object.entries(tokens)) {
    assert.ok(screen.includes(`<span data-type="${id}">`), id);
    assert.ok(screen.includes(`<code>${id}</code>`), id);
    assert.ok(screen.includes(`[data-type="${id}"] { ${textStyle(style)} }`), id);
  }
  for (const [, id] of screen.matchAll(/ data-type="([^"]+)"/g)) assert.ok(tokens[id], id);
  const id = 'ds.sys.typescale.body-medium';
  const updated = { ...tokens[id], tracking: 0.1255 };
  change('example/design/typography.json', values => { values[id] = updated; });
  change('core/typography/typography-roles.json', roles => { roles.body.medium = 'Запись в журнале'; });
  change('core/typography/typography.rules.json', rules => { rules.variants.base.label = 'Обычный'; });
  const changed = await render(stories.Screen);
  assert.ok(changed.includes(`[data-type="${id}"] { ${textStyle(updated)} }`));
  assert.ok(changed.includes(`<span data-type="${id}">Запись в журнале</span>`));
  assert.match(changed, /Запись в журнале[\s\S]*?<td>0,1255<\/td>/);
  assert.match(changed, /Обычный<\/label>/);
  assert.ok((await render(stories.Elevation)).includes(textStyle(updated)));
  change('core/typography/typography.rules.json', rules => {
    rules.minLineHeightRatio = updated['line-height'] / updated.size + 1;
  });
  await assert.rejects(render(stories.Screen), /typography.rules.json/);
  changes.clear();

  const baseline = await render(stories.Baseline);
  assert.ok(dataLinks(baseline).includes('/pr/1/example/design/colors.json'));
  assert.match(baseline, /Все проверенные пары соответствуют/);
  assert.match(baseline, /<details>\s*<summary>[^<]+<\/summary>\s*<div class="scheme-values">/);
  const groups = JSON.parse(readFileSync('core/colors/color-roles.json'));
  const names = Object.assign({}, ...Object.values(groups));
  const { themes } = JSON.parse(readFileSync('example/design/colors.json')).palette;
  for (const [name, values] of Object.entries(themes)) {
    const rows = [...baseline.matchAll(/<ul class="palette-row pair-(\w+)">([\s\S]*?)<\/ul>/g)]
      .filter(([, theme]) => theme === name).map(([,, row]) => row).join('');
    const swatches = [...rows.matchAll(/data-role="([^"]+)"[^>]*>\s*<span>([^<]+)<\/span><code>([^<]+)<\/code>/g)];
    assert.deepEqual(swatches.map(([, role]) => role).sort(), Object.keys(values).sort());
    for (const [, role, label, hex] of swatches) {
      assert.equal(label, names[role]);
      assert.equal(hex, values[role]);
    }
  }
  change('example/design/colors.json', scheme => {
    scheme.palette.description = 'Палитра расписания';
    const [theme] = Object.values(scheme.palette.themes);
    scheme.palette.themes = {
      light: { ...theme, primary: '#AABBCC', 'on-primary': '#AABBCC', success: '#BBDDCC', 'on-error': '#123456', 'on-warning': '#102030' },
      dark: { ...theme, primary: '#FFCCBB', focus: '#BBDDCC', 'inverse-primary': '#335577', shadow: '#123456', scrim: '#234567' },
    };
  });
  change('core/colors/color-roles.json', roles => {
    roles.primary.primary = 'Тестовое действие';
    roles.inverse['inverse-on-surface'] = 'Тестовый текст';
    roles.inverse['inverse-primary'] = 'Тестовый акцент';
  });
  const color = await render(stories.Color);
  assert.ok(color.includes('--primary: #AABBCC;'));
  assert.ok(color.includes('--primary: #FFCCBB;'));
  assert.ok(color.includes('--success: #BBDDCC;'));
  assert.ok(color.includes('--focus: #BBDDCC;'));
  assert.ok(color.includes('background: var(--primary); color: var(--on-primary)'));
  assert.ok(color.includes('Фон <code>primary</code></span> <code>#AABBCC</code>'));
  assert.ok(color.includes('Фон <code>primary</code></span> <code>#FFCCBB</code>'));
  assert.ok(color.includes('Текст <code>on-error</code></span> <code>#123456</code>'));
  assert.ok(color.includes('Текст <code>on-warning</code></span> <code>#102030</code>'));
  assert.ok(color.includes('Действие <code>inverse-primary</code></span> <code>#335577</code>'));
  assert.ok(color.includes('Тень <code>shadow</code></span> <code>#123456</code>'));
  assert.ok(color.includes('Затемнение <code>scrim</code></span> <code>#234567</code>'));
  assert.ok((await render(stories.Elevation)).includes('--shadow: #123456;'));
  change('example/design/elevation.json', data => { data.scrimOpacity = 47; });
  const effects = await render(stories.Color);
  assert.ok(effects.includes('--scrim-opacity: 47%'));
  assert.ok(effects.includes('Затемнение 47 %'));
  assert.match(color, /class="sample-inverse-on-surface">Тестовый текст<\/span>\s*<span class="sample-inverse-primary"[^>]*>Тестовый акцент/);
  assert.match(color, /class="sample-on-primary">Тестовое действие<\/span>/);
  const schemes = await render(stories.Baseline);
  assert.match(schemes, /light · on-primary на primary — 1:1, минимум 4,5:1/);
  assert.match(schemes, /data-role="primary"[^>]+>\s*<span>Тестовое действие<\/span><code>#AABBCC<\/code>/);
  assert.match(schemes, /Тестовое действие<code>primary<\/code>/);
  assert.match(schemes, /<caption>Палитра расписания<\/caption>/);
  assert.match(schemes, /<code>primary<\/code>/);
  assert.match(await render(stories.Overview), /--primary: #AABBCC;/);

  // Поля и порог подбора меняются вместе с документами, без повторной сборки.
  change('example/design/colors.json', ({ palette }) => {
    palette.themes = { dark: { ...palette.themes.dark, primary: '#123456', 'on-primary': '#FEDCBA' } };
  });
  change('core/colors/colors.rules.json', rules => { rules.contrast.text = 5; });
  const custom = await render(stories.CustomBrand);
  assert.match(custom, /class="match-sample"[^>]+>Тестовое действие<\/span>/);
  assert.doesNotMatch(color + schemes + custom, /Записаться|Все даты|Новинка|Запись удалена|Открытый урок|Основы рисунка/);
  const singlePalette = await render(stories.Baseline);
  assert.doesNotMatch(singlePalette, /class="palette-row pair-light"/);
  assert.match(singlePalette, /class="palette-row pair-dark"/);
  assert.match(custom, /<strict-color-match data-minimum="5">/);
  assert.match(custom, /id="match-fill" value="#123456"/);
  assert.match(custom, /id="match-text" value="#FEDCBA"/);
  assert.match(custom, /не ниже 5:1/);
  const singleTheme = await render(stories.Color);
  assert.match(singleTheme, /<color-pair class="pair-dark">/);
  assert.match(singleTheme, /data-background="primary" data-foreground="on-primary" data-minimum="5"/);
  assert.match(singleTheme, /<input type="color" name="primary" value="#123456" aria-label="Фон primary">/);
  assert.doesNotMatch(singleTheme, /<color-pair class="pair-light"/);
  assert.doesNotMatch(custom, /data-scheme="light"/);
  const customPath = './core/colors/custom-brand.md';
  changes.set(customPath, readFileSync(customPath, 'utf8').replace('<!-- demo:match -->', ''));
  assert.doesNotMatch(await render(stories.CustomBrand), /<strict-color-match/);

  // Каждая роль видна в справочнике. В таблицу схемы входят только роли со значениями.
  const { pairs } = JSON.parse(readFileSync('core/colors/colors.rules.json'));
  const active = Object.values(themes)[0];
  const disclosure = color.match(/<details>[\s\S]*?<\/details>/)?.[0] ?? '';
  const visible = color.replace(disclosure, '');
  const pending = Object.values(groups).flatMap(group => Object.keys(group)).filter(role => !Object.hasOwn(active, role));
  assert.equal(Boolean(disclosure), pending.length > 0);
  for (const background of pairs['on-surface-variant'].backgrounds) {
    assert.ok(visible.includes(`name="surface-role" value="${background}"`));
    for (const foreground of ['on-surface', 'on-surface-variant']) {
      assert.ok(visible.includes(`background: var(--${background}); color: var(--${foreground})`));
    }
  }
  for (const { foreground, contrast } of Object.values(pairs)) {
    const size = contrast === 'largeText' ? ' sample-large' : '';
    assert.ok(visible.includes(`class="sample-${foreground}${size}"`), foreground);
  }
  for (const role of Object.values(groups).flatMap(group => Object.keys(group))) {
    assert.ok(color.includes(`<code>${role}</code>`), role);
    assert.equal(schemes.includes(`<code>${role}</code>`), Object.hasOwn(active, role), role);
    assert.equal(visible.includes(`<code>${role}</code>`), Object.hasOwn(active, role), role);
    assert.equal(disclosure.includes(`<dt><code>${role}</code></dt>`), !Object.hasOwn(active, role), role);
  }

  // В одной карточке меняются обе заливки и два общих цвета текста.
  for (const [role, pair] of Object.entries(pairs)) {
    if (!Object.hasOwn(groups.fixed, role)) continue;
    for (const background of pair.backgrounds) {
      assert.ok(color.includes(`data-background="${background}" data-foreground="${role}"`));
    }
  }
  change('example/design/colors.json', ({ palette }) => {
    for (const theme of Object.values(palette.themes)) theme['on-primary-fixed-variant'] = '#143014';
  });
  const fixed = await render(stories.Color);
  assert.equal(fixed.match(/name="on-primary-fixed-variant" value="#143014"/g).length, 1);
  assert.ok(fixed.includes('Пояснение <code>on-primary-fixed-variant</code></span> <code>#143014</code>'));
  change('example/design/colors.json', ({ palette }) => {
    const [theme] = Object.values(palette.themes);
    palette.themes = { light: { ...theme, 'primary-fixed': '#ABCDEF' }, dark: { ...theme, 'primary-fixed': '#ACDEFF' } };
  });
  for (const story of [stories.Baseline, stories.CustomBrand]) {
    assert.match(await render(story), /primary-fixed — укажите один цвет во всех темах .*#ABCDEF.*#ACDEFF/);
  }
  const different = await render(stories.Color);
  assert.match(different, /name="primary-fixed" value="#ABCDEF"/);
  assert.match(different, /name="primary-fixed" value="#ACDEFF"/);
  changes.clear();

  // Для новой текстовой пары достаточно добавить значения и правило в опубликованные JSON.
  change('core/colors/color-roles.json', ({ surface }) => {
    surface['example-container'] = 'Фон примера';
    surface['on-example-container'] = 'Текст примера';
  });
  const rolesPath = './core/colors/color-roles.md';
  changes.set(rolesPath, readFileSync(rolesPath, 'utf8').replace('Дополнительные роли', 'Роли для согласования'));
  const pendingPage = await render(stories.Color);
  assert.match(pendingPage, /<details><summary>Роли для согласования<\/summary>[\s\S]*?<dt><code>example-container<\/code><\/dt>/);
  assert.doesNotMatch(pendingPage, /<dt><code>primary-fixed<\/code>/);
  change('example/design/colors.json', ({ palette }) => {
    for (const theme of Object.values(palette.themes)) {
      theme['example-container'] = theme['surface-container'];
      theme['on-example-container'] = theme['on-surface'];
    }
  });
  change('core/colors/colors.rules.json', ({ pairs }) => {
    pairs['example-container'] = {
      foreground: 'on-example-container', backgrounds: ['example-container'], contrast: 'text',
    };
    pairs.warning.contrast = 'largeText';
  });
  const extended = await render(stories.Color);
  assert.match(await render(stories.Baseline), /data-role="on-example-container"/);
  assert.match(extended, /<span class="sample-on-example-container">[^<\s][^<]*<\/span>/);
  assert.ok(extended.includes('Текст <code>on-example-container</code>'));
  assert.ok(extended.includes('class="sample-on-warning sample-large"'));
  assert.ok(extended.includes('Линия <code>outline</code>'));
  assert.ok(extended.includes('Линия <code>outline-variant</code>'));
  assert.doesNotMatch(extended, /<dt><code>(on-)?example-container<\/code>/);
  changes.clear();

  // Заголовки, текст, ссылки и порядок разделов задаёт Markdown.
  const index = './core/colors/color.md';
  changes.set(index, readFileSync(index, 'utf8')
    .replace('# Цвет', '# Палитра')
    .replace('[Основа]', '[Готовая схема]'));
  assert.match(await render(stories.Overview), /<header>[^]*?<p>Палитра,/);
  assert.match(await render(stories.Overview), /<h2>Палитра<\/h2>/);
  for (const [file, story] of [['color-roles', stories.Color], ['baseline', stories.Baseline], ['custom-brand', stories.CustomBrand]]) {
    const path = `./core/colors/${file}.md`;
    const source = readFileSync(path, 'utf8');
    changes.set(path, source.replace(/^# .+/m, '# Другая страница') + '\n## Новый раздел\n\nИспользуйте **пару**.\n');
    const page = await render(story);
    assert.match(page, /<h1>Другая страница<\/h1>/);
    assert.match(page, />Готовая схема<\/a>/);
    assert.match(page, /<h2>Новый раздел<\/h2>\s*<p>Используйте <strong>пару<\/strong>\.<\/p>/);
    assert.equal(page.match(/aria-current="page"/g)?.length, 1);
  }

  changes.clear();

  // Одна шкала задаёт образцы, панель над таблицей и диалог на странице цвета.
  const elevationPath = './core/elevation/elevation.md';
  const shadowFile = 'example/design/elevation.json';
  change(shadowFile, data => Object.assign(data, {
    shadowScale: 1.25, keyOpacity: 19.5, ambientOpacity: 12, scrimOpacity: 37.5,
  }));
  change('core/elevation/elevation.rules.json', ({ levels }) => {
    levels[2].use = 'Панель над расписанием';
    levels[2].layers[1].blur = 7;
    levels[3].layers[1].spread = 4;
  });
  const depth = await render(stories.Elevation);
  const panel = shadowCSS([
    { offsetX: 0, offsetY: 1.25, blur: 2.5, spread: 0, opacity: 19.5 },
    { offsetX: 0, offsetY: 2.5, blur: 8.75, spread: 2.5, opacity: 12 },
  ]);
  assert.ok(depth.includes('Панель над расписанием'));
  assert.ok(depth.includes('box-shadow: ' + panel));
  assert.ok(depth.includes('--panel-shadow: ' + panel));
  assert.ok(depth.includes('2,5 / 8,75 / 2,5'));
  assert.ok(depth.includes('Ближний слой · 19,5 %'));
  assert.ok(depth.includes('Затемнение — 37,5 %'));
  assert.ok(dataLinks(depth).includes('/pr/1/example/design/elevation.json'));
  const dialog = await render(stories.Color);
  assert.match(dialog, /<dl class="effect-summary"[^>]*>(\s*<dt>[^<]+<\/dt><dd>\d+<\/dd>){2,}/);
  assert.ok(dialog.includes('--scrim-opacity: 37.5%'));
  assert.ok(dialog.includes('Затемнение 37,5 %'));
  assert.match(dialog, /--dialog-shadow: .*19\.5%.*calc\(5px .*12%/);
  changes.set(elevationPath, '# Глубина\n\nВыберите уровень.\n\n## Размеры\n\n<!-- demo:values -->');
  const short = await render(stories.Elevation);
  assert.match(short, /<h1>Глубина<\/h1>[\s\S]*<h2>Размеры<\/h2>[\s\S]*<table class="scale"/);
  assert.doesNotMatch(short, /<figure|<ul class="depth-scale"/);
  assert.match(await render(stories.Overview), /<h2>Глубина<\/h2>\s*<p>Выберите уровень\.<\/p>/);
  changes.set('./' + shadowFile, '{"keyOpacity": 8, "keyOpacity": 9}');
  await assert.rejects(render(stories.Elevation), /keyOpacity повторяется/);
  changes.clear();

  // Ошибка в настройках теней затрагивает только две страницы с тенями.
  change(shadowFile, data => { data.scrimOpacity = 100; });
  for (const story of [stories.Elevation, stories.Color]) {
    await assert.rejects(render(story), /scrimOpacity/);
  }
  requests.clear();
  for (const story of Object.values(stories)) {
    if (story !== stories.Elevation && story !== stories.Color) await render(story);
  }
  assert.ok(!requests.has('./' + shadowFile));
  assert.ok(!requests.has('./core/elevation/elevation.rules.json'));
  changes.clear();

  // Задаём обе шкалы целиком, чтобы проверка не зависела от оформления продукта.
  const shapeFile = './example/design/shape.json';
  const baseFile = 'example/design/spacing.json';
  function setGeometry(small, medium, large, space100) {
    changes.set(shapeFile, JSON.stringify({
      'ds.sys.shape.corner.small': small,
      'ds.sys.shape.corner.medium': medium,
      'ds.sys.shape.corner.large': large,
    }));
    changes.set('./' + baseFile, JSON.stringify({ 'ds.sys.measurement.space100': space100 }));
  }

  setGeometry(3, 10, 14, 6);
  const geometry = await render(stories.Geometry);
  assert.ok(geometry.includes('--radius-medium: calc(0.625rem * var(--scale, 1) * var(--radius-scale, 1))'));
  assert.ok(geometry.includes('Снаружи <code>medium</code> · 10, на стыках <code>none</code> · 0'));
  assert.ok(dataLinks(geometry).includes('/pr/1/example/design/shape.json'));
  assert.ok((await render(stories.Spacing)).includes('--radius-medium: calc(0.625rem'));
  assert.ok(geometry.includes('<code>full</code> <strong>22</strong>'));
  assert.ok(geometry.includes('<code>full</code> <strong>12</strong>'));
  changes.clear();

  setGeometry(6, 20, 60, 6);
  const limited = await render(stories.Geometry);
  assert.ok(limited.includes('Снаружи <code>medium</code> · 20 → 16'));
  assert.ok(limited.includes('Внешний радиус <code>large</code> · 60 → 48'));
  assert.ok(limited.includes('Внутренний радиус · 45</strong>'));
  changes.clear();

  const shapePath = './core/shape/shape.md';
  setGeometry(2, 4, 8, 8);
  changes.set(shapePath, '# Углы\n\nНовая вводная.\n\n## Рамка\n\n<!-- demo:nested -->');
  const frame = await render(stories.Geometry);
  assert.match(frame, /<h1>Углы<\/h1>[\s\S]*<h2>Рамка<\/h2>[\s\S]*class="nested"/);
  assert.doesNotMatch(frame, /<ul class="radius-scale"|<div class="shape-groups"/);
  // При внешнем радиусе 8 проверяем три расстояния — 4, 8 и 16.
  assert.deepEqual([...frame.matchAll(/Внутренний радиус · ([^<]+)<\/strong>/g)].map(m => m[1]), ['4', '0', '0']);
  assert.match(await render(stories.Overview), /<h2>Углы<\/h2>\s*<p>Новая вводная\.<\/p>/);
  setGeometry(3, 7, 15, 6.5);
  const nested = await render(stories.Geometry);
  assert.ok(nested.includes('Внутренний радиус · 8,5</strong>'));
  assert.ok(nested.includes('padding: 0.40625rem; border-radius: 0.9375rem'));
  assert.ok(nested.includes('border-radius: 0.53125rem'));
  setGeometry(0, 7, 15, 6.5);
  await assert.rejects(render(stories.Geometry), /small.*больше нуля/);
  changes.set(shapeFile, '{"small":1,"small":4}');
  await assert.rejects(render(stories.Geometry), /small повторяется в shape.json/);
  changes.clear();

  // Схема, таблица и CSS используют одну вычисленную шкалу.
  const rulesFile = 'core/spacing/spacing.rules.json';
  const { percentages, prefix } = JSON.parse(readFileSync(rulesFile));
  const base = JSON.parse(readFileSync(baseFile))[prefix + 100];
  const spacingPath = './core/spacing/spacing.md';
  const originalSpacing = await render(stories.Spacing);
  assert.ok(originalSpacing.includes(`href="${encodeURI('#токены')}" target="_self"`));
  assert.ok(originalSpacing.includes('<h2 id="токены">Токены</h2>'));
  assert.ok(originalSpacing.includes(`href="${encodeURI('#своя-шкала')}" target="_self"`));
  assert.ok(originalSpacing.includes('<h2 id="своя-шкала">Своя шкала</h2>'));
  const rows = originalSpacing.match(/<tr>[\s\S]*?<\/tr>/g);
  for (const [, token] of readFileSync(spacingPath, 'utf8').matchAll(/`(ds\.[^`]+|space\d+)`/g)) {
    const id = token.startsWith('ds.') ? token : prefix + token.slice('space'.length);
    assert.ok(rows.some(row => row.includes(`<small>${id}</small>`)), id);
  }
  assert.equal(rows.filter(row => row.includes('spacing-value')).length, percentages.length);
  for (const percent of percentages) {
    const id = prefix + percent;
    const size = base * (percent / 100);
    const name = id.slice('ds.sys.measurement.'.length);
    const row = rows.find(html => html.includes('<code>' + name + '</code>'));
    const displayed = row?.match(/<span class="spacing-value">([^<]+)<\/span>/)?.[1];
    assert.ok(row?.includes(id), id);
    assert.equal(displayed, size.toLocaleString('ru-RU', { maximumSignificantDigits: 15 }), id);
    assert.ok(originalSpacing.includes(`--${id.replaceAll('.', '-')}: `), id);
  }

  change(rulesFile, data => { data.percentages.reverse(); });
  assert.equal(await render(stories.Spacing), originalSpacing);
  changes.set('./' + baseFile, '{"ds.sys.measurement.space100": 6, "ds.sys.measurement.space100": 8}');
  await assert.rejects(render(stories.Spacing), /space100 повторяется/);
  changes.clear();

  change(baseFile, data => { data['ds.sys.measurement.space100'] = 6; });
  const spacing = await render(stories.Spacing);
  const cardSize = 'calc(0.75rem * var(--scale, 1) * var(--spacing-scale, 1))';
  assert.ok(spacing.includes(`--ds-sys-measurement-space200: ${cardSize}`));
  assert.ok((await render(stories.Baseline)).includes(`--ds-sys-measurement-space200: ${cardSize}`));
  assert.match(spacing, /<code>space200<\/code> · 12/);
  assert.match(spacing, /padding-bracket" aria-hidden="true">12/);
  assert.ok(spacing.includes(`<span class="spacing-value">12</span><i aria-hidden="true" style="--distance: ${cardSize}"`));

  assert.ok(spacing.includes('padding: var(--ds-sys-measurement-space200)'));
  assert.ok(spacing.includes('gap: var(--ds-sys-measurement-space150)'));
  assert.match(spacing, /<code>space150<\/code> · 9/);
  assert.match(spacing, /<code>space300<\/code> · 18/);
  changes.clear();

  change(rulesFile, data => { data.percentages = data.percentages.filter(p => p !== 200); });
  await assert.rejects(render(stories.Spacing), /нет токена ds\.sys\.measurement\.space200/);
  changes.clear();

  change(baseFile, data => { data['ds.sys.measurement.space200'] = 16; });
  await assert.rejects(render(stories.Spacing), /единственным ключом.*space100/);
  changes.clear();

  change(rulesFile, rules => { rules.percentages.push(100); });
  await assert.rejects(render(stories.Spacing), /spacing.rules.json/);
  changes.clear();

  changes.set(spacingPath, [
    '# Расстояния', 'Описание **шкалы**.', '## Размеры', '<!-- demo:scale -->',
    '## Пример', '[Правила](spacing.rules.json)', '<!-- demo:measure -->',
  ].join('\n\n'));
  const reorderedSpacing = await render(stories.Spacing);
  assert.match(reorderedSpacing, /<h1>Расстояния<\/h1>\s*<p>Описание <strong>шкалы<\/strong>\.<\/p>/);
  assert.match(reorderedSpacing, /<h2>Размеры<\/h2>[\s\S]*spacing-table[\s\S]*<h2>Пример<\/h2>[\s\S]*spacing-inspector/);
  assert.deepEqual(dataLinks(reorderedSpacing), ['/pr/1/core/spacing/spacing.rules.json', '/pr/1/example/design/spacing.json']);
  assert.match(await render(stories.Overview), /<h2>Расстояния<\/h2>\s*<p>Описание <strong>шкалы<\/strong>\.<\/p>/);
  changes.set(spacingPath, '# Отступы\n\nТолько текст.');
  assert.doesNotMatch(await render(stories.Spacing), /<fieldset|<table/);
  changes.set(spacingPath, '# Отступы\n\n<!-- demo:unknown -->');
  await assert.rejects(render(stories.Spacing), /Нет примера «unknown»/);
  changes.clear();

  const iconsPath = './core/icons/icons.md';
  const baseIcons = await render(stories.Icons);
  const paths = [...baseIcons.matchAll(/mask-image: url\('([^']+)'\)/g)].map(match => match[1]);
  assert.equal(new Set(paths).size, 4);
  for (const path of paths) {
    assert.ok(published.has(new URL(path, preview).pathname), path);
  }
  assert.ok(baseIcons.includes('3:1'));
  assert.ok(dataLinks(baseIcons).includes('/pr/1/core/icons/icons.rules.json'));
  assert.ok(!dataLinks(baseIcons).some(path => path.startsWith('/pr/1/example/design/')));
  const typography = await render(stories.Screen);
  change('example/config/web.json', web => { web.iconPreviewSizes = [19.5]; });
  const customIcons = await render(stories.Icons);
  assert.equal(customIcons.match(/<input type="radio" name="icon-size"/g).length, 1);
  assert.ok(customIcons.includes('19,5'));
  assert.ok(customIcons.includes('--size: calc(1.21875rem * var(--scale, 1))'));
  assert.ok(customIcons.includes('--inline-size: calc(1.21875rem * var(--scale, 1) * var(--text-scale, 1))'));
  assert.equal(await render(stories.Screen), typography);
  change('example/config/web.json', web => { web.iconPreviewSizes = [0]; });
  await assert.rejects(render(stories.Icons), /iconPreviewSizes/);
  assert.equal(await render(stories.Screen), typography);
  changes.clear();

  // Сочетание проверяем на примере, не ограничивая высоту строки в типографике.
  change('example/config/web.json', web => { web.iconPreviewSizes = [16, 18, 20]; });
  change('example/design/typography.json', values => {
    values['ds.sys.typescale.body-large']['line-height'] = 18;
    values['ds.sys.typescale.emphasized.body-large']['line-height'] = 18;
  });
  assert.equal((await render(stories.Icons)).match(/Иконка выше строки \(18\)/g).length, 1);
  await render(stories.Screen);
  changes.clear();
  changes.set(iconsPath, [
    '# Знаки', 'Название и назначение.', '## Рисунок', '<!-- demo:grid -->',
    '## Выравнивание', '<!-- demo:comparison -->',
  ].join('\n\n'));
  assert.match(await render(stories.Icons), /<h1>Знаки<\/h1>[\s\S]*icon-diagrams">[\s\S]*icon-comparison">/);
  assert.match(await render(stories.Overview), /<h2>Знаки<\/h2>\s*<p>Название и назначение\.<\/p>/);
});
