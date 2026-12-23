import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createServer } from 'vite';
import storybook from '../../.storybook/main.js';
import config from '../config/web.json' with { type: 'json' };

const css = readFileSync('web/tokens.css', 'utf8');
const files = readdirSync('storybook').filter(name => /\.(?:js|css|html)$/.test(name));
const preview = new URL('https://example.org/pr/1/');

function checkSystemName(text, source) {
  const match = text.match(/(?<![\w/-])(?:strict|srtict|design[ -]?forge)(?![\w/-])/i);
  if (match) assert.fail(`Уберите «${match[0]}» из текста в ${source}`);
}

test('В данных демонстрации нет названия дизайн-системы', () => {
  for (const dir of ['example-design', 'storybook/config']) {
    for (const file of readdirSync(dir, { recursive: true })) {
      const path = dir + '/' + file;
      if (!file.endsWith('.json')) continue;
      checkSystemName(readFileSync(path, 'utf8'), path);
    }
  }
});

test('Код ядра и Storybook не содержит копий цветов и встроенных значений продукта', () => {
  const modules = readdirSync('core', { recursive: true }).filter(file => file.endsWith('.js'));
  for (const file of [...modules.map(f => 'core/' + f), ...files.map(f => 'storybook/' + f)]) {
    const source = readFileSync(file, 'utf8');
    assert.doesNotMatch(source, /#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})\b/i, file);
    assert.doesNotMatch(source, /example-design\/|['"]\.{1,2}\/[^'"]+\.(?:md|markdown)\b/, file);
    assert.doesNotMatch(source, /(?:from|import)\s*\(?\s*['"][^'"]*tokens\.json\b/, file);
  }
});

test('Storybook подключает готовый CSS и публикует его вместе с JSON, иконками и шрифтами', () => {
  const head = readFileSync('.storybook/preview-head.html', 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const links = head.match(/<link\b[^>]*>/gi) ?? [];
  assert.ok(links.some(link => /\srel\s*=\s*["']stylesheet["']/i.test(link) &&
    /\shref\s*=\s*["']\.\/tokens\.css["']/.test(link)), 'Подключите ./tokens.css как таблицу стилей');
  assert.deepEqual(storybook.staticDirs, [
    { from: '../web/tokens.css', to: '/tokens.css' },
    { from: '../example-design/tokens.json', to: '/tokens.json' },
    { from: '../example-design/resources/icons', to: '/icons' },
    { from: '../example-design/resources/fonts', to: '/fonts' },
  ]);
});

test('Vite видит test-results в авторских токенах и сохраняет исключения', async t => {
  const root = mkdtempSync(join(tmpdir(), 'storybook (1) {a,b}-'));
  const tokens = 'example-design/tokens';
  const watched = [`${tokens}/comp`, `${tokens}/test-results`, `${tokens}/extra/test-results/deep`];
  const ignored = [
    'test-results', `${tokens}/generated/test-results`,
    `${tokens}/test-results/.git`, `${tokens}/extra/test-results/deep/node_modules`,
  ];
  for (const folder of [...watched, ...ignored]) mkdirSync(join(root, folder), { recursive: true });
  const server = await createServer(storybook.viteFinal({
    root, plugins: [], configFile: false, optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, hmr: false },
  }));
  t.after(async () => {
    await server.close();
    rmSync(root, { recursive: true, force: true });
  });
  await t.waitFor(() => {
    const paths = server.watcher.getWatched();
    for (const folder of watched) assert.ok(paths[join(root, folder)], folder);
  });
  const paths = server.watcher.getWatched();
  for (const folder of ignored) assert.ok(!paths[join(root, folder)], folder);

  const custom = storybook.viteFinal({ plugins: [], server: { watch: { ignored: '**/local/**' } } });
  assert.equal(custom.server.watch.ignored, '**/local/**');
});

test('При изменении исходных данных Storybook обновляет токены только после успешной проверки', t => {
  const root = mkdtempSync(join(tmpdir(), 'storybook-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const path of ['package.json', 'build-tokens.js', 'core', 'example-design', 'web']) {
    cpSync(path, join(root, path), { recursive: true });
  }
  const source = join(root, 'example-design/foundations/spacing.json');
  const output = join(root, 'example-design/tokens.json');
  const watcher = new EventEmitter();
  const messages = [];
  const { plugins } = storybook.viteFinal({ plugins: [] });
  plugins[0].configureServer({
    config: { root, logger: { error: t.mock.fn() } },
    watcher, ws: { send: message => messages.push(message) },
  });
  function emit(event, file, expected = 'full-reload') {
    watcher.emit('all', event, file);
    const received = messages.splice(0);
    assert.deepEqual(received.map(message => message.type), expected ? [expected] : [], event + ' ' + file);
    return received[0];
  }

  writeFileSync(source, '{"space100":6}');
  emit('change', source);
  const tokens = readFileSync(output, 'utf8');
  assert.equal(JSON.parse(tokens).ds.sys.measurement.space200, 12);
  const styles = join(root, 'web/tokens.css');
  const generated = readFileSync(styles, 'utf8');
  assert.match(generated, /--ds-sys-measurement-space200: 12px;/);

  for (const event of ['add', 'change', 'unlink']) {
    for (const file of [
      styles, output, join(root, 'example-design/tokens/generated/colors.json'),
      join(root, 'example-design/tokens/generated/nested/own.JSON'),
    ]) emit(event, file, null);
  }
  for (const file of [
    'core/README.md', 'core/components/button.json', 'core/scripts/copy-docs.js', 'core/scripts/check.js',
    'core/foundations/state/state.json', 'core/foundations/icons/rules/icons.rules.json',
    'core/foundations/icons/scripts/svg.js', 'core/foundations/colors/scripts/palette.js',
    'core/foundations/colors/scripts/color-match.js', 'example-design/tokens/notes.txt',
  ]) emit('change', join(root, file), null);

  writeFileSync(source, '{"space100":0}');
  const error = emit('change', source, 'error');
  assert.match(error.err.message, /spacing\.json/);
  assert.equal(readFileSync(output, 'utf8'), tokens);
  assert.equal(readFileSync(styles, 'utf8'), generated);

  writeFileSync(source, '{"space100":6}');
  for (const file of [
    'core/scripts/token-links.js', 'core/foundations/colors/scripts/color-contrast.js',
    'core/foundations/spacing/rules/spacing.rules.json', 'web/build.js', 'build-tokens.js',
  ]) emit('change', join(root, file));

  const folder = join(root, 'example-design/tokens');
  const nested = join(folder, 'extra/tokens/generated/deep');
  mkdirSync(nested, { recursive: true });
  mkdirSync(join(folder, 'comp'), { recursive: true });
  mkdirSync(join(folder, 'test-results'), { recursive: true });
  const authors = [
    join(folder, 'comp/probe.json'), join(folder, 'test-results/probe.json'),
    join(folder, '.json'), join(nested, 'motion.JSON'),
  ];
  if (process.platform !== 'win32') authors.push(join(nested, 'на\nстроке.json'));
  for (const author of authors) {
    for (const [event, value] of [['add', 20], ['change', 80], ['unlink', null]]) {
      if (value) writeFileSync(author, JSON.stringify({ comp: { probe: { $type: 'duration', fade: value } } }));
      else rmSync(author);
      emit(event, author);
      assert.equal(JSON.parse(readFileSync(output)).ds.comp.probe?.fade, value ?? undefined);
      const css = readFileSync(styles, 'utf8');
      if (value) assert.ok(css.includes(`--ds-comp-probe-fade: ${value}ms;`));
      else assert.equal(css, generated);
    }
  }
  const config = join(root, 'example-design/.designconfig.json');
  writeFileSync(config, '{"prefix":"alpha"}');
  emit('change', config);
  assert.equal(readFileSync(styles, 'utf8'), generated.replaceAll('--ds-', '--alpha-'));
});

test('Storybook читает готовый tokens.json при каждом открытии страницы', async t => {
  const original = readFileSync('example-design/tokens.json', 'utf8');
  let data;
  let applied;
  const preference = { matches: false, addEventListener() {} };
  globalThis.matchMedia = query => {
    assert.equal(query, '(prefers-color-scheme: dark)');
    return preference;
  };
  function sourcePalette(sys) {
    const { $type, ...colors } = sys.color;
    return Object.fromEntries(Object.entries(colors).map(([role, token]) => [role, token.$value]));
  }
  function reset() {
    preference.matches = false;
    data = JSON.parse(original);
    applied = structuredClone({ ...data.ds.sys, color: sourcePalette(data.ds.sys) });
    return data.ds.sys;
  }
  function twoThemes() {
    const sys = reset();
    for (const pair of Object.values(sourcePalette(sys))) {
      pair.light ??= pair.dark;
      pair.dark ??= pair.light;
    }
    applied.color = structuredClone(sourcePalette(sys));
    return sys;
  }
  reset();

  // Подменяем вычисленные стили независимо от ответа fetch с исходными значениями.
  globalThis.document = {
    addEventListener() {},
    documentElement: {},
    body: { append() {} },
    createElement: () => ({ style: {}, dataset: {}, append(child) { child.parentElement = this; }, remove() {} }),
  };
  globalThis.getComputedStyle = element => {
    if (element === document.documentElement) return { colorScheme: Object.keys(applied.color.primary).join(' ') };
    const { style, parentElement } = element;
    const [prefix] = Object.keys(data);
    if (style.height) {
      assert.ok(style.height.includes(`var(--${prefix}-sys-measurement-`), style.height);
      const [, height, token] = style.height.match(/([\d.]+)px - 2 \* var\(--[\w-]+-sys-measurement-(\w+)\)/);
      return { height: Math.max(0, Number(height) - 2 * applied.measurement[token]) + 'px' };
    }
    assert.ok(style.backgroundColor.startsWith(`var(--${prefix}-sys-color-`), style.backgroundColor);
    const [, role] = style.backgroundColor.match(/^var\(--[\w-]+-sys-color-([\w-]+)\)$/);
    const hex = applied.color[role][parentElement.style.colorScheme];
    if (!hex) return { backgroundColor: 'rgba(0, 0, 0, 0)' };
    const rgb = hex.slice(1).match(/../g).map(channel => parseInt(channel, 16));
    return { backgroundColor: `rgb(${rgb.join(', ')})` };
  };
  t.after(() => {
    delete globalThis.document;
    delete globalThis.matchMedia;
    delete globalThis.getComputedStyle;
  });

  const vite = await createServer({ server: { middlewareMode: true, hmr: false, watch: null } });
  t.after(() => vite.close());

  const fetch = t.mock.method(globalThis, 'fetch', async (path, options) => {
    assert.equal(path, './tokens.json');
    assert.equal(options.cache, 'no-store');
    return Response.json(data);
  });

  async function render(story, web) {
    const calls = fetch.mock.callCount();
    const loaded = await story.loaders[0]();
    assert.equal(fetch.mock.callCount(), calls + 1);
    if (web) loaded.design.web = { ...loaded.design.web, ...web };
    return story.render({}, { name: story.name, loaded });
  }

  const stories = {};
  for (const file of files.filter(name => name.endsWith('.stories.js'))) {
    const module = await vite.ssrLoadModule('/storybook/' + file);
    for (const [name, story] of Object.entries(module)) {
      if (name === 'default') continue;
      stories[name] = story;
      const result = await render(story);
      assert.ok(result.includes(`<h1>${story.name}</h1>`), name);
      assert.doesNotMatch(result, /href="[^"]*(?:reference=|\.(?:md|markdown)\b)|<article\b/, file);
      checkSystemName(`${module.default.title} ${story.name} ${result}`, `${file} (${name})`);
      assert.equal(await render(story), result, file);
      assert.doesNotMatch(result, /<!--\s*(?:demo|rule):|undefined|NaN|(?<![\w-])(?:roleNames|contrast|type)\.[\w-]+\b/, file);
      assert.doesNotMatch(result, /(?:\b|\d)U\b/, file);
      assert.doesNotMatch(result, /--ds-sys-[\w-]+\s*:/, file);
      const declarations = new Set([...(css + result).matchAll(/--([\w-]+)\s*:/g)].map(m => m[1]));
      for (const [, id] of result.matchAll(/var\(--([\w-]+)\)/g)) {
        assert.ok(declarations.has(id), `В ${file} нет значения --${id}`);
      }
    }
  }

  const overview = await render(stories.Overview);
  const links = [...overview.matchAll(/href="([^"]+)"/g)].map(([, href]) => new URL(href, preview));
  assert.equal(links.length, 6);
  for (const url of links) {
    assert.equal(url.pathname, preview.pathname);
    assert.match(url.searchParams.get('path'), /^\/story\/стили-/);
  }
  assert.match(overview, /class="swatch"/);
  assert.match(overview, /class="sheet"/);
  assert.match(overview, /class="corner"/);
  assert.match(overview, /class="gap"/);
  assert.match(overview, /icons\/clock\.svg/);
  assert.match(overview, /Аа/);

  fetch.mock.mockImplementationOnce(() => new Response(null, { status: 404 }));
  await assert.rejects(render(stories.Overview), /tokens.json — HTTP 404/);
  for (data of [{}, { ds: {}, alpha: {} }, { 'a.b': {} }]) {
    await assert.rejects(render(stories.Overview), /tokens.json.*префикс/);
  }
  data = { alpha: {} };
  await assert.rejects(render(stories.Overview), /tokens.json.*alpha\.sys/);

  await t.test('После замены префикса во всех образцах меняются только имена и ссылки на переменные', async () => {
    for (const story of Object.values(stories)) {
      reset();
      const original = await render(story);
      const system = data.ds;
      for (const prefix of ['alpha', 'a-2']) {
        data = JSON.parse(JSON.stringify({ [prefix]: system }).replaceAll('{ds.', '{' + prefix + '.'));
        const expected = original.replaceAll('ds.sys.', prefix + '.sys.')
          .replaceAll('--ds-', `--${prefix}-`).replace('data-prefix="ds"', `data-prefix="${prefix}"`);
        assert.equal(await render(story), expected, story.name);
      }
    }
  });

  await t.test('Типографика, включая усиленные стили и межбуквенный интервал', async () => {
    const sys = reset();
    const pairs = JSON.parse(readFileSync('example-design/foundations/typography.json'));
    const tokens = {};
    for (const [name, { emphasized, ...base }] of Object.entries(pairs)) {
      tokens['ds.sys.typescale.' + name] = base;
      tokens['ds.sys.typescale.emphasized.' + name] = { ...base, ...emphasized };
    }
    const screen = await render(stories.Screen);
    const face = screen.match(/@font-face\s*\{[^}]+\}/)?.[0];
    assert.ok(face?.includes(`font-family: ${JSON.stringify(config.font)}`));
    assert.ok(face.includes(`url("./fonts/${config.fontFile}")`));
    assert.ok(face.includes(`font-weight: ${config.fontWeightRange.join(' ')}`));
    for (const id of Object.keys(tokens)) {
      assert.ok(screen.includes(`<span data-type="${id}">`), id);
      assert.ok(screen.includes(`<code>${id}</code>`), id);
      const prefix = '--' + id.replaceAll('.', '-');
      assert.ok(screen.includes(`[data-type="${id}"] { font-size: calc(var(${prefix}-size)`), id);
      for (const key of ['line-height', 'tracking', 'weight']) assert.ok(screen.includes(`var(${prefix}-${key})`));
    }
    for (const [, id] of screen.matchAll(/ data-type="([^"]+)"/g)) assert.ok(tokens[id], id);
    const id = 'ds.sys.typescale.body-medium';
    const updated = { ...tokens[id], tracking: 0.1255 };
    sys.typescale['body-medium'].$value = updated;
    const changed = await render(stories.Screen);
    assert.equal(changed.split('</style>')[0], screen.split('</style>')[0]);
    assert.match(changed, /Данные таблицы[\s\S]*?<td>0,1255<\/td>/);
    assert.match(changed, /Базовый<\/label>/);
    assert.ok((await render(stories.Elevation)).includes('var(--ds-sys-typescale-body-medium-tracking)'));
  });

  await t.test('Цветовые роли, пары и проверка контраста', async () => {
    const sys = reset();
    const baseline = await render(stories.Baseline);
    assert.match(baseline, /Все проверенные пары соответствуют/);
    assert.match(baseline, /<details>\s*<summary>[^<]+<\/summary>\s*<div class="scheme-values">/);
    const groups = JSON.parse(readFileSync('core/foundations/colors/rules/color-roles.json'));
    const names = Object.assign({}, ...Object.values(groups));
    const { themes } = JSON.parse(readFileSync('example-design/foundations/colors.json')).palette;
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
    // Две темы с разными значениями, включая специально нарушенный контраст.
    for (const pair of Object.values(sourcePalette(sys))) {
      const value = pair.light ?? pair.dark;
      Object.assign(pair, { light: value, dark: value });
    }
    function applyTheme(name, values) {
      for (const [role, hex] of Object.entries(values)) sys.color[role].$value[name] = hex;
    }
    applyTheme('light', { primary: '#AABBCC', 'on-primary': '#AABBCC', success: '#BBDDCC', 'on-error': '#123456', 'on-warning': '#102030' });
    applyTheme('dark', { primary: '#FFCCBB', focus: '#BBDDCC', 'inverse-primary': '#335577', shadow: '#123456', scrim: '#234567' });
    applied.color = structuredClone(sourcePalette(sys));
    const color = await render(stories.Color);
    assert.doesNotMatch(color, /--ds-sys-color-[\w-]+\s*:/);
    assert.ok(color.includes('background: var(--ds-sys-color-primary); color: var(--ds-sys-color-on-primary)'));
    assert.ok(color.includes('Фон <code>primary</code></span> <code>#AABBCC</code>'));
    assert.ok(color.includes('Фон <code>primary</code></span> <code>#FFCCBB</code>'));
    assert.ok(color.includes('Текст <code>on-error</code></span> <code>#123456</code>'));
    assert.ok(color.includes('Текст <code>on-warning</code></span> <code>#102030</code>'));
    assert.ok(color.includes('Действие <code>inverse-primary</code></span> <code>#335577</code>'));
    assert.ok(color.includes('Тень <code>shadow</code></span> <code>#123456</code>'));
    assert.ok(color.includes('Затемнение <code>scrim</code></span> <code>#234567</code>'));
    assert.ok((await render(stories.Elevation)).includes('var(--ds-sys-shadow-level2)'));
    sys.opacity.scrim = 47;
    const effects = await render(stories.Color);
    assert.ok(effects.includes('var(--ds-sys-opacity-scrim)'));
    assert.ok(effects.includes('Затемнение 47 %'));
    assert.match(color, /class="sample-inverse-on-surface">На инверсном фоне<\/span>\s*<span class="sample-inverse-primary"[^>]*>Инверсный главный/);
    assert.match(color, /class="sample-on-primary">Главный<\/span>/);
    const schemes = await render(stories.Baseline);
    assert.match(schemes, /light · on-primary на primary — 1:1, минимум 4,5:1/);
    assert.match(schemes, /data-role="primary"[^>]+>\s*<span>Главный<\/span><code>#AABBCC<\/code>/);
    assert.match(schemes, /Главный<code>primary<\/code>/);
    assert.match(schemes, /<code>primary<\/code>/);
    assert.match(await render(stories.Overview), /var\(--ds-sys-color-primary\)/);

    // В демонстрации есть только роли со значениями.
    const { pairs } = JSON.parse(readFileSync('core/foundations/colors/rules/colors.rules.json'));
    const active = Object.values(themes)[0];
    for (const background of pairs['on-surface-variant'].backgrounds) {
      assert.ok(color.includes(`name="surface-role" value="${background}"`));
      for (const foreground of ['on-surface', 'on-surface-variant']) {
        assert.ok(color.includes(`background: var(--ds-sys-color-${background}); color: var(--ds-sys-color-${foreground})`));
      }
    }
    for (const { foreground, contrast } of Object.values(pairs)) {
      const size = contrast === 'largeText' ? ' sample-large' : '';
      assert.ok(color.includes(`class="sample-${foreground}${size}"`), foreground);
    }
    for (const role of Object.values(groups).flatMap(group => Object.keys(group))) {
      assert.equal(schemes.includes(`<code>${role}</code>`), Object.hasOwn(active, role), role);
      assert.equal(color.includes(`<code>${role}</code>`), Object.hasOwn(active, role), role);
    }

    // В одной карточке меняются обе заливки и два общих цвета текста.
    for (const [role, pair] of Object.entries(pairs)) {
      if (!Object.hasOwn(groups.fixed, role)) continue;
      for (const background of pair.backgrounds) {
        assert.ok(color.includes(`data-background="${background}" data-foreground="${role}"`));
      }
    }
    sys.color['on-primary-fixed-variant'].$value = { light: '#143014', dark: '#143014' };
    applied.color = structuredClone(sourcePalette(sys));
    const fixed = await render(stories.Color);
    assert.equal(fixed.match(/name="on-primary-fixed-variant" value="#143014"/g).length, 1);
    assert.ok(fixed.includes('Пояснение <code>on-primary-fixed-variant</code></span> <code>#143014</code>'));
    sys.color['primary-fixed'].$value = { light: '#ABCDEF', dark: '#ACDEFF' };
    applied.color = structuredClone(sourcePalette(sys));
    for (const story of [stories.Baseline, stories.CustomBrand]) {
      assert.match(await render(story), /primary-fixed — укажите один цвет во всех темах .*#ABCDEF.*#ACDEFF/);
    }
    const different = await render(stories.Color);
    assert.match(different, /name="primary-fixed" value="#ABCDEF"/);
    assert.match(different, /name="primary-fixed" value="#ACDEFF"/);
  });

  await t.test('Цвет подписи, выбор пары и контраст зависят от CSS, код на плашке — от JSON', async () => {
    const sys = twoThemes();
    for (const name of ['light', 'dark']) {
      applied.color.primary[name] = '#000000';
      applied.color['on-primary'][name] = '#FFFFFF';
    }
    const label = html => html.match(/data-role="on-primary" style="([^"]+)"/)[1];
    const sample = html => html.match(/<ul class="color-pairs scheme-samples">[\s\S]*?<\/ul>/)[0];
    const before = sample(await render(stories.CustomBrand));
    assert.match(before, /<strong>21:1<\/strong>/);
    for (const name of ['light', 'dark']) {
      sys.color.primary.$value[name] = '#FFEEDD';
      sys.color['on-primary'].$value[name] = '#000000';
    }
    const palette = await render(stories.Baseline);
    assert.match(label(palette), /color: black/);
    assert.match(palette, /data-role="on-primary"[^>]+>\s*<span>[^<]+<\/span><code>#000000<\/code>/);
    assert.equal(sample(await render(stories.CustomBrand)), before);
    for (const name of ['light', 'dark']) applied.color['on-primary'][name] = '#000000';
    assert.match(label(await render(stories.Baseline)), /color: white/);
    assert.match(sample(await render(stories.CustomBrand)), /<strong>1:1<\/strong> · Недостаточно для обычного текста/);
  });

  await t.test('Подписи палитры раскрывают ссылки каждой темы и постоянные цвета из JSON', async () => {
    const { color } = twoThemes();
    data.ds.signal = { $type: 'color', base: '#123456', name: '{ds.signal.base}', dark: '#654321' };
    color.primary.$value = { light: '{ds.signal.name}', dark: '{ds.signal.dark}' };
    color.secondary = '#ABCDEF';
    color.tertiary = { $value: '{ds.signal.name}' };
    const palette = await render(stories.Baseline);
    const labels = [...palette.matchAll(/data-role="([^"]+)"[^>]*>\s*<span>[^<]+<\/span><code>([^<]+)<\/code>/g)];
    const values = role => labels.filter(([, name]) => name === role).map(([,, hex]) => hex);
    assert.deepEqual(values('primary'), ['#123456', '#654321']);
    assert.deepEqual(values('secondary'), ['#ABCDEF', '#ABCDEF']);
    assert.deepEqual(values('tertiary'), ['#123456', '#123456']);
  });

  await t.test('Доступные темы и тема по умолчанию определяются по CSS', async () => {
    const sys = twoThemes();
    for (const pair of Object.values(sourcePalette(sys))) delete pair.light;
    const overview = await render(stories.Overview);
    assert.match(overview, /name="color-scheme" value="light" checked/);
    assert.doesNotMatch(overview, /<section data-scheme=/);
    assert.equal(overview.match(/name="color-scheme"/g).length, 2);
    assert.match(await render(stories.Baseline), /data-role="primary"[^>]+>\s*<span>[^<]+<\/span><code>—<\/code>/);
    twoThemes();
    for (const pair of Object.values(applied.color)) delete pair.light;
    const dark = await render(stories.Overview);
    assert.match(dark, /<p>Тёмная тема<\/p>/);
    assert.doesNotMatch(dark, /name="color-scheme"/);
    for (const pair of Object.values(applied.color)) delete pair.dark;
    await assert.rejects(render(stories.Overview), /tokens.css/);
  });

  await t.test('При двух темах начальный выбор и подбор цвета учитывают настройки пользователя', async () => {
    twoThemes();
    preference.matches = true;
    applied.color.primary = { light: '#FEDCBA', dark: '#102030' };
    assert.match(await render(stories.Overview), /name="color-scheme" value="dark" checked/);
    assert.match(await render(stories.CustomBrand), /id="match-fill" value="#102030"/);
    delete applied.color.primary.dark;
    assert.match(await render(stories.CustomBrand), /id="match-fill" value="#FEDCBA"/);
    delete applied.color.secondary.light;
    await assert.rejects(render(stories.Overview), /--ds-sys-color-secondary/);
  });

  await t.test('Вложенный контур скрывается только при нехватке места по CSS', async () => {
    const sys = reset();
    sys.measurement.space200 = 48;
    applied.measurement.space200 = 16;
    const fits = await render(stories.Geometry);
    assert.ok(fits.includes('--inset: var(--ds-sys-measurement-space200)'));
    assert.ok(fits.includes('<code>space200</code> · 48'));
    sys.measurement.space200 = 16;
    applied.measurement.space200 = 48;
    const empty = await render(stories.Geometry);
    assert.ok(!empty.includes('--inset: var(--ds-sys-measurement-space200)'));
    assert.match(empty, /для внутреннего контура нет места/);
  });

  await t.test('Продукт с одной темой', async () => {
    const sys = reset();
    for (const name of ['light', 'dark']) {
      for (const [role, values] of Object.entries(sourcePalette(sys))) {
        sys.color[role].$value = { [name]: values.light ?? values.dark };
      }
      sys.color.primary.$value[name] = '#123456';
      sys.color['on-primary'].$value[name] = '#FEDCBA';
      applied.color = structuredClone(sourcePalette(sys));
      const custom = await render(stories.CustomBrand);
      const color = await render(stories.Color);
      const palette = await render(stories.Baseline);
      const other = name === 'light' ? 'dark' : 'light';
      assert.ok(palette.includes(`class="palette-row pair-${name}"`));
      assert.ok(color.includes(`<color-pair class="pair-${name}" data-scheme="${name}">`));
      assert.ok(!palette.includes(`class="palette-row pair-${other}"`));
      assert.ok(!color.includes(`<color-pair class="pair-${other}">`));
      assert.ok(!custom.includes(`data-scheme="${other}"`));
      assert.doesNotMatch(color + palette + custom, /name="color-scheme"|Записаться|Все даты|Новинка|Запись удалена|Открытый урок|Основы рисунка/);
      assert.match(custom, /id="match-fill" value="#123456"/);
      assert.match(custom, /id="match-text" value="#FEDCBA"/);
      assert.match(custom, /<color-match data-minimum="4\.5">/);
      assert.match(color, /data-background="primary" data-foreground="on-primary" data-minimum="4\.5"/);
      assert.match(color, /<input type="color" name="primary" value="#123456" aria-label="Фон primary">/);
    }
  });

  await t.test('Уровни, тени и затемнение в образцах, панели и диалоге', async () => {
    const sys = reset();
    sys.opacity.scrim = 37.5;
    sys.elevation.level2 = 4;
    sys.shadow.level2.$value = [
      { offsetX: 0, offsetY: 1.25, blur: 2.5, spread: 0, opacity: 19.5 },
      { offsetX: 0, offsetY: 2.5, blur: 8.75, spread: 2.5, opacity: 12 },
    ];
    sys.shadow.level3.$value[0].opacity = 19.5;
    Object.assign(sys.shadow.level3.$value[1], { spread: 5, opacity: 12 });
    const panel = 'var(--ds-sys-shadow-level2)';
    const depth = await render(stories.Elevation);
    assert.ok(depth.includes('level2</code></th><td>4</td>'));
    assert.ok(depth.includes('box-shadow: ' + panel));
    assert.ok(depth.includes('aside { box-shadow: ' + panel));
    assert.ok(depth.includes('2,5 / 8,75 / 2,5'));
    assert.ok(depth.includes('1,25 / 2,5 / 0 · 19,5 %'));
    assert.ok(depth.includes('Затемнение — 37,5 %'));
    assert.ok((await render(stories.Overview)).includes('box-shadow: ' + panel));
    const dialog = await render(stories.Color);
    assert.match(dialog, /<dl class="effect-summary"[^>]*>(\s*<dt>[^<]+<\/dt><dd>\d+<\/dd>){2,}/);
    assert.ok(dialog.includes('var(--ds-sys-opacity-scrim)'));
    assert.ok(dialog.includes('Затемнение 37,5 %'));
    assert.ok(dialog.includes('box-shadow: var(--ds-sys-shadow-level3)'));
  });

  await t.test('Радиусы и расстояния между контурами', async () => {
    const sys = reset();
    function setGeometry(small, medium, large, space100) {
      Object.assign(sys.shape.corner, { small, medium, large });
      Object.assign(sys.measurement, { space50: space100 / 2, space100, space200: space100 * 2 });
    }

    setGeometry(3, 10, 14, 6);
    const geometry = await render(stories.Geometry);
    assert.ok(geometry.includes('var(--ds-sys-shape-corner-medium)'));
    assert.ok(geometry.includes('Снаружи <code>medium</code> · 10, на стыках <code>none</code> · 0'));
    assert.ok((await render(stories.Spacing)).includes('var(--ds-sys-shape-corner-medium)'));
    assert.ok(geometry.includes('<code>full</code> <strong>22</strong>'));
    assert.ok(geometry.includes('<code>full</code> <strong>12</strong>'));

    setGeometry(6, 20, 60, 6);
    const limited = await render(stories.Geometry);
    assert.ok(limited.includes('Снаружи <code>medium</code> · 20 → 16'));
    assert.ok(limited.includes('Внешний радиус <code>large</code> · 60 → 48'));
    assert.ok(limited.includes('Внутренний радиус · 45</strong>'));

    setGeometry(2, 4, 8, 8);
    const frame = await render(stories.Geometry);
    // При внешнем радиусе 8 проверяем три расстояния — 4, 8 и 16.
    assert.deepEqual([...frame.matchAll(/Внутренний радиус · ([^<]+)<\/strong>/g)].map(m => m[1]), ['4', '0', '0']);
    setGeometry(3, 7, 15, 6.5);
    const nested = await render(stories.Geometry);
    assert.ok(nested.includes('Внутренний радиус · 8,5</strong>'));
    assert.ok(nested.includes('--inset: var(--ds-sys-measurement-space100)'));
    assert.ok(nested.includes('border-radius: max(0px, var(--outer) - var(--inset))'));
  });

  await t.test('Отступы, подписи и CSS используют готовые значения каждой ступени', async () => {
    const sys = reset();
    const originalSpacing = await render(stories.Spacing);
    const rows = originalSpacing.match(/<tr>[\s\S]*?<\/tr>/g);
    assert.equal(rows.filter(row => row.includes('spacing-value')).length, Object.keys(sys.measurement).length - 1);
    for (const [name, size] of Object.entries(sys.measurement)) {
      if (name === '$type') continue;
      const id = 'ds.sys.measurement.' + name;
      const row = rows.find(html => html.includes('<code>' + name + '</code>'));
      const displayed = row?.match(/<span class="spacing-value">([^<]+)<\/span>/)?.[1];
      assert.ok(row?.includes(id), id);
      assert.equal(displayed, size.toLocaleString('ru-RU', { maximumSignificantDigits: 15 }), id);
      assert.ok(row.includes(`var(--${id.replaceAll('.', '-')})`), id);
    }

    // Меняем готовые значения независимо от базового шага. Повторный расчёт дал бы другой результат.
    Object.assign(sys.measurement, { space150: 9, space200: 12, space300: 18 });
    const spacing = await render(stories.Spacing);
    const cardSize = 'var(--ds-sys-measurement-space200)';
    assert.equal(spacing.split('</style>')[0], originalSpacing.split('</style>')[0]);
    assert.match(spacing, /<code>space200<\/code> · 12/);
    assert.match(spacing, /padding-bracket" aria-hidden="true">12/);
    assert.ok(spacing.includes(`<span class="spacing-value">12</span><i aria-hidden="true" style="--distance: ${cardSize}"`));

    assert.ok(spacing.includes('padding: var(--ds-sys-measurement-space200)'));
    assert.ok(spacing.includes('gap: var(--ds-sys-measurement-space150)'));
    assert.match(spacing, /<code>space150<\/code> · 9/);
    assert.match(spacing, /<code>space300<\/code> · 18/);
    delete sys.measurement.space200;
    await assert.rejects(render(stories.Spacing), /нет токена ds\.sys\.measurement\.space200/);
  });

  await t.test('Иконки загружаются отдельно и учитывают высоту строки из токенов', async () => {
    const sys = reset();
    const baseIcons = await render(stories.Icons);
    const paths = [...baseIcons.matchAll(/mask-image: url\('([^']+)'\)/g)].map(match => match[1]);
    assert.equal(new Set(paths).size, 4);
    for (const path of paths) {
      const url = new URL(path, preview);
      assert.match(url.pathname, /^\/pr\/1\/icons\/[\w-]+\.svg$/);
      assert.ok(readFileSync('example-design/resources/' + path).length);
    }
    assert.match(baseIcons, /class="icon-diagrams"/);
    const customIcons = await render(stories.Icons, { iconPreviewSizes: [19.5] });
    assert.equal(customIcons.match(/<input type="radio" name="icon-size"/g).length, 1);
    assert.ok(customIcons.includes('19,5'));
    assert.ok(customIcons.includes('--size: calc(1.21875rem * var(--scale, 1))'));
    assert.ok(customIcons.includes('--inline-size: calc(1.21875rem * var(--scale, 1) * var(--text-scale, 1))'));
    await assert.rejects(render(stories.Icons, { iconPreviewSizes: [0] }), /iconPreviewSizes/);
    sys.typescale['body-large'].$value['line-height'] = 18;
    sys.typescale.emphasized['body-large'].$value['line-height'] = 18;
    const shortLine = await render(stories.Icons, { iconPreviewSizes: [16, 18, 20] });
    assert.equal(shortLine.match(/Иконка выше строки \(18\)/g).length, 1);
    await render(stories.Screen);
  });
});
