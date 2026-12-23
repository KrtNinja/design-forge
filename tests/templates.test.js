import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import test from 'node:test';
import { checkButtonCriteria, checkHandoff, foundations, markdownLinks, readToken } from './docs.js';
import { parameters } from './values.js';
import { product } from './product.js';

const buttonFile = 'tokens/comp/button.json';
const buttonArticle = 'docs/components/button/README.md';
const index = 'docs/README.md';
const resources = ['icons/add.svg', 'fonts/text.ttf'];
const both = ['light', 'dark'];

function temporary(t) {
  const root = mkdtempSync(join(tmpdir(), 'templates-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

function contents(root) {
  return Object.fromEntries(readdirSync(root, { recursive: true, withFileTypes: true })
    .filter(item => item.isFile()).map(item => {
      const file = join(item.parentPath, item.name);
      return [relative(root, file), readFileSync(file)];
    }));
}

function project(t) {
  const cwd = temporary(t);
  const path = file => join(cwd, file);
  cpSync('core', path('core'), { recursive: true });
  function write(file, value) {
    mkdirSync(dirname(path(file)), { recursive: true });
    writeFileSync(path(file), typeof value === 'string' ? value : JSON.stringify(value));
  }
  const read = file => readFileSync(path(file), 'utf8');
  const run = (script, ...args) => execFileSync(process.execPath, [`core/scripts/${script}.js`, ...args], { cwd });
  function handoff() {
    const root = temporary(t);
    for (const part of ['docs', 'resources', 'tokens.json']) cpSync(path(part), join(root, part), { recursive: true });
    return root;
  }
  return { cwd, path, read, write, run, handoff };
}

test('В комплекте без компонентов есть статьи семи основ и нет параметров состояний', t => {
  const { path, read, run } = project(t);
  run('copy-docs', 'templates/');
  assert.deepEqual(readdirSync(path('templates')), ['docs']);
  assert.ok(!existsSync(path('templates/docs/components')));
  const text = read('templates/' + index);
  assert.doesNotMatch(text, /Компоненты|components\//);
  const links = markdownLinks(text);
  for (const name of foundations) {
    const file = `foundations/${name}/README.md`;
    assert.ok(links.has(file), file);
    assert.equal(read('templates/docs/' + file), read('core/docs/' + file));
  }
  assert.ok(links.has('tokens/README.md'));
  assert.equal(read('templates/docs/tokens/README.md'), read('core/docs/tokens/README.md'));
});

test('Копирование в новую и пустую папки не читает настройку и не пишет рядом. Ошибки сохраняют всё', t => {
  const { cwd, path, write, run } = project(t);
  write('foundations/state.json', 'Свои параметры');
  write(buttonFile, 'Свои значения');
  write(index, 'Свои статьи');
  write('.designconfig.json', '{');
  const outside = contents(cwd);
  run('copy-docs', 'templates/', 'button');
  assert.deepEqual(contents(path('templates/docs')), contents(path('core/docs')));
  assert.deepEqual(readFileSync(path('templates/' + buttonFile)), readFileSync(path('core/components/button.json')));
  assert.deepEqual(readFileSync(path('templates/foundations/state.json')), readFileSync(path('core/foundations/state/state.json')));
  write('.designconfig.json', { prefix: 'alpha' });
  for (const dir of ['new/.', 'empty/', 'empty/.']) {
    if (dir.startsWith('empty')) mkdirSync(path('empty'));
    run('copy-docs', dir, 'button', 'button');
    assert.deepEqual(contents(path(dir)), contents(path('templates')));
    rmSync(path(dir), { recursive: true });
  }
  write('templates/' + buttonArticle, 'Правки дизайнера');
  write('templates/' + buttonFile, 'Изменённая кнопка');
  const before = contents(cwd);
  for (const [args, reason] of [
    [['templates/', 'button'], /пустую/],
    [['templates/.', 'button'], /пустую/],
    [['other/', 'button', 'unknown'], /unknown.*нет такого шаблона/],
    [['other/', '../button'], /нет такого шаблона/],
  ]) {
    const result = spawnSync(process.execPath, ['core/scripts/copy-docs.js', ...args], { cwd, encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.match(result.stderr, reason);
    assert.deepEqual(contents(cwd), before);
    assert.ok(!existsSync(path('other')));
  }
  rmSync(path('templates'), { recursive: true });
  write('.designconfig.json', '{');
  assert.deepEqual(contents(cwd), outside);
});

test('Копирование отклоняет ссылку вместо папки и проверяет фактический путь при переходе через ..', {
  skip: process.platform === 'win32',
}, t => {
  const { cwd, path, run } = project(t);
  mkdirSync(path('data/child'), { recursive: true });
  symlinkSync('data/child', path('link'));
  for (const folder of ['link/', 'link/.']) {
    const result = spawnSync(process.execPath, ['core/scripts/copy-docs.js', folder], { cwd, encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /пустую/);
    assert.deepEqual(readdirSync(path('data/child')), []);
  }
  run('copy-docs', 'link/../templates/.');
  assert.ok(existsSync(path('data/templates/' + index)));
  assert.ok(!existsSync(path('templates')));
});

// Состав поставки задаём независимо от шаблонов. Макеты файлов нужны только для проверки путей.
function design(t, { themes = both, button = true } = {}) {
  const app = project(t);
  const { path, read, write, run } = app;
  run('copy-docs', 'templates/', ...button ? ['button'] : []);
  for (const part of readdirSync(path('templates'))) renameSync(path('templates/' + part), path(part));
  const { state, ...data } = parameters();
  const palette = data.colors.palette.themes;
  data.colors.palette.themes = Object.fromEntries(themes.map(key => [key, palette[key]]));
  for (const colors of Object.values(data.colors.palette.themes)) colors['on-warning-container'] = '#703100';
  for (const [name, values] of Object.entries(data)) write('foundations/' + name + '.json', values);
  let text = read(index);
  if (!button) {
    rmSync(path('docs/foundations/state'), { recursive: true });
    text = text.replace(/^- .*\(foundations\/state\/README\.md\).*$/m, '');
  }
  const names = themes.map(name => '`' + name + '`').join(', ');
  write(index, text.replace(/^Доступные темы .*$/m, 'Темы — ' + names + '.')
    .replace(/^Файлы шрифтов .*$/m, '[Текст, 400 и 500](../resources/fonts/text.ttf). [Добавить](../resources/icons/add.svg).'));
  write('resources/icons/add.svg', '<svg xmlns="http://www.w3.org/2000/svg"><path d="M1 4h6M4 1v6"/></svg>');
  write('resources/fonts/text.ttf', 'Контрольный файл шрифта');
  run('generate', '.');
  return app;
}

for (const themes of [['light'], ['dark'], both]) {
  test(`Статьи без кнопки и состояний ведут к значениям для тем ${themes.join(', ')}`, t => {
    const { handoff, run, read } = design(t, { themes, button: false });
    run('assemble', '.');
    const root = handoff();
    const tokens = checkHandoff(root, { topics: foundations.filter(name => name !== 'state'), themes, resources });
    assert.equal(tokens.ds.sys.state, undefined);
    assert.match(read('docs/foundations/spacing/README.md'), /`sys.measurement.space150`/);
    assert.equal(readToken(tokens, 'sys.measurement.space150'), 9.75);
    const colors = read('docs/foundations/colors/README.md');
    assert.ok(markdownLinks(colors).has('color-roles.md'));
    for (const role of ['primary', 'on-primary']) {
      const name = 'sys.color.' + role;
      assert.ok(colors.includes('`' + name + '`'));
      const color = readToken(tokens, name);
      for (const theme of themes) assert.equal(color[theme], parameters().colors.palette.themes[theme][role]);
    }
    const original = read(index);
    writeFileSync(join(root, index), original.replace(/`(light|dark)`/, ''));
    assert.throws(() => checkHandoff(root, { topics: foundations.filter(name => name !== 'state'), themes }), /Темы в оглавлении/);
  });
}

test('Кнопка сохраняет 18 значений, 164 ссылки и 15 критериев. У всех трёх размеров иконка следует за стилем', t => {
  const { handoff, path, read, run, write } = design(t);
  const text = read(buttonFile);
  const source = JSON.parse(text);
  const { button } = source.comp;
  assert.equal(text.match(/"\$value"/g).length, 18);
  assert.equal(text.match(/"\{[^}]+\}"/g).length, 164);
  const typed = ($type, $value) => ({ $type, $value });
  assert.deepEqual(button.motion.shape, { duration: typed('duration', 100), easing: typed('keyword', 'ease-out') });
  for (const [variant, background, label] of [
    ['filled', 'primary', 'on-primary'],
    ['tonal', 'secondary-container', 'on-secondary-container'],
    ['elevated', 'surface-container-low', 'on-surface'],
  ]) {
    const style = button[variant];
    assert.equal(style.container.color, `{sys.color.${background}}`, variant + '.container.color');
    assert.equal(style['label-text'].color, `{sys.color.${label}}`, variant + '.label-text.color');
    assert.deepEqual(style.disabled.container.opacity, typed('opacity', 12), variant + '.disabled.container.opacity');
    for (const [name, role] of Object.entries(style.role)) {
      if (!role.container) continue;
      assert.notEqual(role.container.color, role['label-text'].color,
        `${variant}.role.${name} — фон и подпись ссылаются на один цвет`);
    }
  }
  for (const variant of ['outlined', 'text']) {
    const style = button[variant];
    assert.equal(style['label-text'].color, '{sys.color.on-surface}');
    assert.deepEqual(style.container.color, typed('color', 'transparent'));
    assert.deepEqual(style.disabled.container.color, typed('color', 'transparent'));
  }
  assert.deepEqual(button.outlined.disabled.outline.opacity, typed('opacity', 12));
  for (const state of ['hovered', 'pressed']) {
    assert.deepEqual(button.filled[state]['state-layer'].color, typed('color', '#000000'));
  }
  run('assemble', '.');
  const root = handoff();
  const expected = { components: ['button'], resources, themes: both };
  const tokens = checkHandoff(root, expected);
  checkButtonCriteria(root);
  assert.deepEqual(tokens.ds.comp, JSON.parse(JSON.stringify(source.comp).replaceAll('"{', '"{ds.')));
  const { outlined } = tokens.ds.comp.button;
  assert.equal(outlined.role.warning['label-text'].color, '{ds.sys.color.on-warning-container}');
  assert.equal(outlined.outline.color, '{ds.sys.color.outline}');
  assert.deepEqual(Object.keys(outlined.role.warning), ['label-text']);
  for (const part of [outlined.icon, outlined.hovered['state-layer'], outlined.pressed['state-layer']]) {
    assert.equal(part.color, '{ds.comp.button.outlined.label-text.color}');
  }
  for (const [size, height] of [['xsmall', 32], ['small', 40], ['medium', 56]]) {
    assert.deepEqual(button[size].container['min-height'], typed('dimension', height), size + '.container.min-height');
    assert.deepEqual(button[size].outlined.outline.width, typed('dimension', 1), size + '.outlined.outline.width');
    assert.equal(button[size].icon.size, `{comp.button.${size}.label-text.line-height}`);
    assert.notEqual(readToken(tokens, `comp.button.${size}.icon.size`), 18);
    button[size]['label-text'] = '{sys.typescale.body-small}';
  }
  write(buttonFile, source);
  run('assemble', '.');
  const changed = checkHandoff(handoff(), expected);
  for (const size of ['xsmall', 'small', 'medium']) {
    assert.equal(readToken(changed, `comp.button.${size}.icon.size`), 18);
  }
  const original = readFileSync(path('tokens.json'));
  run('assemble', '.', '--output', 'repeat.json');
  assert.deepEqual(readFileSync(path('repeat.json')), original);
  assert.deepEqual(readFileSync(path('tokens.json')), original);
});

const badgeArticle = 'docs/components/badge/README.md';
const pair = { components: ['button', 'badge'], resources, themes: both };

function withBadge(t) {
  const app = design(t);
  const { read, write, run } = app;
  const { filled, outlined, small, motion } = JSON.parse(read(buttonFile)).comp.button;
  outlined.role.warning['label-text'].color = '{brand.ink}';
  write(buttonFile, { comp: { button: { filled, outlined, small, motion } } });
  write(buttonArticle, `# Кнопка

Используйте Filled для главного действия, Outlined для дополнительного. Доступен только размер S.
В [токенах](../../../tokens.json) сверьте минимум высоты \`comp.button.small.container.min-height\`
и стиль \`comp.button.small.label-text\`. При переносе растёт высота. Иконка следует за первой строкой.
[Шрифт и иконка](../../README.md#темы-и-ресурсы).

Проверьте, что при выборе warning у Outlined цвет подписи меняется на \`comp.button.outlined.role.warning.label-text.color\`,
а рамка сохраняет цвет \`comp.button.outlined.outline.color\`. Enter и пробел запускают действие один раз.
`);
  write('tokens/brand.json', { brand: {
    blue: { $type: 'color', light: '#17314A', dark: '#243355' },
    ink: { $type: 'color', $value: { light: '{brand.blue.light}', dark: '{brand.blue.dark}' } },
    short: { $type: 'duration', $value: 140 },
    label: '{comp.button.small.label-text}',
  } });
  write('tokens/comp/badge.json', { comp: { badge: {
    fade: '{brand.short}', gap: '{sys.measurement.space50}', style: '{brand.label}', color: '{brand.ink}',
  } } });
  write(index, read(index).replace('## Компоненты', '## Компоненты\n\n- [Метка](components/badge/README.md)'));
  write(badgeArticle, `# Метка

Показывает статус текстом и не получает фокус. Возьмите [значения](../../../tokens.json),
[шрифт и иконку](../../README.md#темы-и-ресурсы). Цвет задаёт \`comp.badge.color\`.
Длительность появления \`comp.badge.fade\` совпадает с общей длительностью \`brand.short\`.

Примените стиль подписи целиком. Сверьте кегль \`comp.badge.style.size\`, высоту строки
\`comp.badge.style.line-height\`, насыщенность \`comp.badge.style.weight\` и интервал \`comp.badge.style.tracking\`.

## Критерии приёмки

1. Расстояние от иконки до текста равно \`comp.badge.gap\`. Без иконки промежуток исчезает.
2. При переносе и увеличении текста до 200 % видна вся подпись.
`);
  run('assemble', '.');
  return app;
}

test('Свой набор кнопок и метка. Смена префикса сохраняет статьи, исходники и все зависимости', t => {
  const { path, read, write, run, handoff } = withBadge(t);
  const initial = checkHandoff(handoff(), pair);
  const snapshot = () => ['docs', 'tokens', 'foundations', 'resources'].map(name => contents(path(name)));
  const before = snapshot();
  const original = read('tokens.json');
  for (const prefix of ['alpha', 'tokens']) {
    write('.designconfig.json', { prefix });
    run('assemble', '.');
    const tokens = checkHandoff(handoff(), pair);
    assert.deepEqual(Object.keys(tokens), [prefix]);
    assert.deepEqual(tokens[prefix], JSON.parse(JSON.stringify(initial.ds).replaceAll('{ds.', '{' + prefix + '.')));
    assert.deepEqual(snapshot(), before);
    assert.deepEqual(Object.keys(tokens[prefix].comp.button).sort(), ['filled', 'motion', 'outlined', 'small']);
    assert.equal(readToken(tokens, 'comp.badge.fade'), 140);
    assert.equal(readToken(tokens, 'comp.badge.gap'), 3.25);
    for (const [field, number] of Object.entries({ size: 17, 'line-height': 23, weight: 400, tracking: 0.25 })) {
      assert.equal(readToken(tokens, 'comp.badge.style.' + field), number);
    }
    assert.deepEqual(readToken(tokens, 'comp.button.outlined.role.warning.label-text.color'),
      { light: `{${prefix}.brand.blue.light}`, dark: `{${prefix}.brand.blue.dark}` });
    assert.equal(readToken(tokens, 'sys.shadow.level2')[0].color, `{${prefix}.sys.color.shadow}`);
  }
  rmSync(path('.designconfig.json'));
  run('assemble', '.');
  assert.equal(read('tokens.json'), original);
});

test('Каждое нарушение обнаруживается в отдельной копии. Восстановление возвращает успешную проверку', t => {
  const { handoff, read } = withBadge(t);
  const badge = read(badgeArticle);
  for (const [file, changed, reason] of [
    [badgeArticle, badge.replace('brand.short', 'brand.shrt'), /brand\.shrt/],
    [badgeArticle, badge.replace('brand.short', 'brnad.short'), /brnad\.short/],
    [badgeArticle, badge.replace('comp.badge.style.weight', 'comp.badge.style.weigth'), /style\.weigth/],
    [index, read(index).replace('](components/badge/README.md)', ']'), /components\/badge/],
    [index, read(index).replace('](foundations/state/README.md)', ']'), /foundations\/state/],
    ['resources/icons/add.svg', null, /add\.svg/],
    ['resources/fonts/text.ttf', null, /text\.ttf/],
  ]) {
    const root = handoff();
    const target = join(root, file);
    const original = readFileSync(target);
    if (changed === null) rmSync(target);
    else writeFileSync(target, changed);
    assert.throws(() => checkHandoff(root, pair), reason);
    writeFileSync(target, original);
    checkHandoff(root, pair);
  }
  const root = handoff();
  const file = join(root, badgeArticle);
  for (const invalid of [
    'sys.color.primary.light', 'sys.shadow.level2.0', 'brand.ink.dark', 'ds.brand.short',
    'comp.button', 'small.icon.size', 'sys.measurement.$type', 'comp.badge.style.$value.size',
    'other.sys.color.primary', 'sys.typescale.body-medium.unknown', 'sys.color.constructor',
  ]) {
    writeFileSync(file, badge + '\n`' + invalid + '`');
    assert.throws(() => checkHandoff(root, pair), error => error.message.includes(invalid));
  }
  writeFileSync(file, badge);
  checkHandoff(root, pair);
});

for (const themes of [[], ['dark']]) {
  test(`Только brand без sys и comp — ${themes.length ? 'тёмная тема' : 'токены не задают темы'}`, t => {
    const { path, write, run, handoff } = project(t);
    const ink = themes.length ? { $value: { dark: '#DDDDDD' } } : '#112233';
    write('tokens/paint.json', { brand: { $type: 'color', ink } });
    cpSync(path('core/docs/tokens'), path('docs/tokens'), { recursive: true });
    mkdirSync(path('resources'));
    write(index, `# Текст

В [токенах](../tokens.json) под корневым ключом найдите цвет \`brand.ink\`. [Справочник](tokens/README.md).

## Темы и ресурсы

${themes.length ? 'Доступна тёмная тема (`dark`).' : 'Токены не задают темы.'} Отдельных файлов нет.

## Единицы и измерение

Длины указывают в единицах макета при масштабе 100 %.

## Масштабирование

При масштабировании цвет сохраняется.
`);
    run('assemble', '.');
    const tokens = checkHandoff(handoff(), { topics: [], themes });
    assert.deepEqual(Object.keys(tokens.ds), ['brand']);
    assert.deepEqual(readToken(tokens, 'brand.ink'), ink.$value ?? ink);
  });
}

test('Переход сохраняет свои варианты, имена, ссылки между компонентами и правки статей', t => {
  const previous = product(t);
  const old = file => join(previous.cwd, file);
  const components = {
    button: {
      outlined: { ink: '{ds.comp.badge.ink}' },
      small: { height: 43, icon: { size: '{ds.sys.typescale.body-medium.line-height}' } },
      motion: { 'duration-ms': 160 },
    },
    badge: { ink: '{ds.sys.color.info}', height: '{ds.comp.button.small.height}' },
    divider: { width: 1.5 },
  };
  const notes = {
    button: 'Только Outlined размера S. При переносе растёт от минимума `ds.comp.button.small.height`.',
    badge: 'Метка повторяет высоту кнопки `ds.comp.badge.height`. Вся подпись видна.',
    divider: 'Тонкий разделитель `ds.comp.divider.width` не получает фокус.',
  };
  const article = name => `docs/components/${name}/README.md`;
  mkdirSync(old('components'));
  for (const [name, data] of Object.entries(components)) {
    writeFileSync(old('components/' + name + '.json'), JSON.stringify({ [name]: data }));
    mkdirSync(dirname(old(article(name))), { recursive: true });
    writeFileSync(old(article(name)), notes[name] + '\n[Токены](../../../tokens.json)');
  }
  const original = previous.build();
  const before = contents(previous.cwd);

  const { cwd, path, read, write, run, handoff } = design(t, { button: false });
  // В контрольной копии переносим авторские значения, не подставляя новую кнопку.
  const typography = {};
  for (const [id, style] of Object.entries(previous.data.typography)) {
    const key = id.split('.').at(-1);
    if (id.includes('.emphasized.')) typography[key].emphasized = { weight: style.weight, tracking: style.tracking };
    else typography[key] = { ...style };
  }
  write('foundations/typography.json', typography);
  for (const name of ['colors', 'elevation']) write('foundations/' + name + '.json', previous.data[name]);
  run('generate', '.');
  const names = Object.keys(original.ds.comp);
  for (const name of names) {
    const text = readFileSync(old(article(name)), 'utf8');
    write(article(name), text.replaceAll('ds.', ''));
    write(index, read(index) + `\n[${name}](components/${name}/README.md)\n`);
  }
  write(buttonFile, { comp: { button: {
    outlined: { ink: '{comp.badge.ink}' },
    small: { height: { $type: 'dimension', $value: 43 }, icon: { size: '{sys.typescale.body-medium.line-height}' } },
    motion: { 'duration-ms': { $type: 'duration', $value: 160 } },
  } } });
  write('tokens/comp/badge.json', { comp: { badge: { ink: '{sys.color.info}', height: '{comp.button.small.height}' } } });
  const divider = 'tokens/comp/divider.json';
  write(divider, { comp: { divider: { width: { $type: 'dimension', $value: 1.5 } } } });
  const expected = { topics: foundations.filter(name => name !== 'state'), components: names, resources, themes: both };
  run('assemble', '.');
  const root = handoff();
  const current = checkHandoff(root, expected);
  const { button, badge } = current.ds.comp;
  assert.deepEqual(button.motion['duration-ms'], { $type: 'duration', $value: 160 });
  const plain = JSON.parse(JSON.stringify(current.ds.comp), (_, value) => value.$value ?? value);
  assert.deepEqual(plain, original.ds.comp);
  assert.deepEqual(readToken(current, 'comp.button.outlined.ink'), original.ds.sys.color.info);
  assert.equal(readToken(current, 'comp.button.small.icon.size'), original.ds.sys.typescale['body-medium']['line-height']);
  assert.equal(badge.height, '{ds.comp.button.small.height}');
  for (const name of names) {
    const text = readFileSync(join(root, article(name)), 'utf8');
    assert.ok(text.includes(notes[name].replaceAll('ds.', '')), name);
  }
  assert.deepEqual(contents(previous.cwd), before);

  const reference = read('tokens.json');
  renameSync(path(divider), path('saved.json'));
  run('assemble', '.');
  assert.throws(() => checkHandoff(handoff(), expected), /Состав компонентов/);
  renameSync(path('saved.json'), path(divider));
  run('assemble', '.');
  assert.equal(read('tokens.json'), reference);
  cpSync(path(divider), path('tokens/copy.json'));
  const failure = spawnSync(process.execPath, ['core/scripts/assemble.js', '.'], { cwd, encoding: 'utf8' });
  assert.equal(failure.status, 1);
  assert.match(failure.stderr, /comp\.divider\.width.*повторно/);
  assert.equal(read('tokens.json'), reference);
  rmSync(path('tokens/copy.json'));
  run('assemble', '.');
  assert.deepEqual(checkHandoff(handoff(), expected), current);
});
