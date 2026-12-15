import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { createServer } from 'vite';

const files = readdirSync('examples');

test('В примерах нет копий цветов, подписей в U и встроенных при сборке правил', () => {
  for (const file of files) {
    const source = readFileSync('examples/' + file, 'utf8');
    assert.doesNotMatch(source, /#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})\b|\dU\b/i, file);
    assert.doesNotMatch(source, /['"]\.\.\/docs\//, file);
  }
});

test('Каждая страница читает опубликованные документы и повторяемо строит пример', async t => {
  const vite = await createServer({ server: { middlewareMode: true, hmr: false, watch: null } });
  t.after(() => vite.close());

  const changes = new Map();
  t.mock.method(globalThis, 'fetch', async (path, options) => {
    assert.match(path, /^\.\/docs\/(?:[\w-]+\/)*[\w-]+(?:\.rules)?\.(md|json)$/);
    assert.equal(options.cache, 'no-store');
    return new Response(changes.get(path) ?? readFileSync(path));
  });

  async function render(story) {
    const loaded = await story.loaders[0]();
    return story.render({}, { loaded });
  }

  const stories = {};
  for (const file of files.filter(name => name.endsWith('.stories.js'))) {
    const module = await vite.ssrLoadModule('/examples/' + file);
    for (const [name, story] of Object.entries(module)) {
      if (name === 'default') continue;
      stories[name] = story;
      const result = await render(story);
      assert.equal(await render(story), result, file);
      assert.doesNotMatch(result, /<!--|undefined|NaN|\b(?:roleNames|contrast|type)\.[\w-]+\b/, file);
      const declarations = new Set([...result.matchAll(/--([\w-]+)\s*:/g)].map(m => m[1]));
      for (const [, id] of result.matchAll(/var\(--([\w-]+)\)/g)) {
        assert.ok(declarations.has(id), `В ${file} нет значения --${id}`);
      }
    }
  }

  // Меняем ответы сервера, сохраняя загруженные модули Storybook.
  function change(file, update) {
    const path = './docs/' + file;
    const value = JSON.parse(readFileSync(path));
    update(value);
    changes.set(path, JSON.stringify(value));
  }

  assert.match(await render(stories.Schemes), /Все проверенные пары соответствуют/);
  change('colors/colors.json', scheme => {
    scheme.palette.description = 'Палитра расписания';
    const [theme] = Object.values(scheme.palette.themes);
    scheme.palette.themes = {
      light: { ...theme, primary: '#AABBCC', 'on-primary': '#AABBCC', success: '#BBDDCC', 'on-error': '#123456', 'on-warning': '#102030' },
      dark: { ...theme, primary: '#FFCCBB', focus: '#BBDDCC' },
    };
  });
  change('colors/colors.rules.json', scheme => {
    scheme.roleNames.primary = 'Тестовое действие';
  });
  const color = await render(stories.Color);
  assert.ok(color.includes('--primary: #AABBCC;'));
  assert.ok(color.includes('--primary: #FFCCBB;'));
  assert.ok(color.includes('--success: #BBDDCC;'));
  assert.ok(color.includes('--focus: #BBDDCC;'));
  assert.ok(color.includes('--swatch-bg: var(--primary);'));
  assert.ok(color.includes('Фон <code>primary</code></span> <code>#AABBCC</code>'));
  assert.ok(color.includes('Фон <code>primary</code></span> <code>#FFCCBB</code>'));
  assert.ok(color.includes('Текст <code>on-error</code></span> <code>#123456</code>'));
  assert.ok(color.includes('Текст <code>on-warning</code></span> <code>#102030</code>'));
  assert.match(color, /<h3>Тестовое действие<\/h3>/);
  const schemes = await render(stories.Schemes);
  assert.match(schemes, /light · on-primary на primary — 1:1, минимум 4,5:1/);
  assert.match(schemes, /для роли «Тестовое действие»/);
  assert.match(schemes, /<caption>Палитра расписания<\/caption>/);
  assert.match(schemes, /<code>primary<\/code>/);
  assert.match(await render(stories.Overview), /--primary: #AABBCC;/);

  const colorsPath = './docs/colors/colors.md';
  changes.set(colorsPath, readFileSync(colorsPath, 'utf8').replace('<!-- rule:color -->', '<!-- rule:color -->\n\nВыберите фон.'));
  for (const story of [stories.Color, stories.Overview]) {
    assert.match(await render(story), /<p>Выберите фон\.<\/p>/);
  }

  change('spacing-scale.json', scale => { scale.layout.find(x => x.id === 'card').units = 7; });
  const spacing = await render(stories.Spacing);
  assert.ok(spacing.includes('--space-card: calc(7 * var(--space))'));
  assert.ok(spacing.includes('<strong>7U</strong>'));

  const path = './docs/design-system-foundations.md';
  const original = readFileSync(path, 'utf8');
  changes.set(path, original.replace('<!-- rule:icons -->', '<!-- rule:icons -->\n\nТестовая фраза.'));
  for (const story of [stories.Icons, stories.Overview]) {
    assert.match(await render(story), /<p>Тестовая фраза\.<\/p>/);
  }
  changes.set(path, original.replace('<!-- rule:icons -->', ''));
  await assert.rejects(render(stories.Icons), /отсутствует правило «icons»/);
});
