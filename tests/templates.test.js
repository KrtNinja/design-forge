import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { checkButtonCriteria, checkHandoff, foundations, markdownLinks, readToken } from './docs.js';
import { parameters } from './values.js';
import { contents, design, project, withBadge } from './product.js';

const buttonFile = 'tokens/comp/button.json';
const buttonArticle = 'docs/components/button/README.md';
const index = 'docs/README.md';
const resources = ['icons/add.svg', 'fonts/text.ttf'];
const both = ['light', 'dark'];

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

test('Ссылки на состояния учитываются по значению, запись шаблона сохраняется', t => {
  const { path, read, write, run } = project(t);
  const source = 'core/components/button.json';
  const escaped = read(source).replaceAll('{sys.state.', '\\u007bsys.state.');
  write(source, escaped);
  run('copy-docs', 'escaped', 'button');
  assert.equal(read('escaped/' + buttonFile), escaped);
  assert.equal(read('escaped/foundations/state.json'), read('core/foundations/state/state.json'));

  write(source, { comp: { button: { delay: { $type: 'duration', $value: 50 } } } });
  run('copy-docs', 'plain', 'button');
  assert.ok(!existsSync(path('plain/foundations/state.json')));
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

for (const themes of [['light'], ['dark'], both]) {
  test(`Статьи без кнопки и состояний ведут к значениям для тем ${themes.join(', ')}`, t => {
    const { handoff, run, read } = design(t, { themes, button: false });
    run('assemble', '.');
    const root = handoff();
    const tokens = checkHandoff(root, { topics: foundations.filter(name => name !== 'state'), components: [], themes, resources });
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
      { light: `{${prefix}.signal.blue.light}`, dark: `{${prefix}.signal.blue.dark}` });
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
    [badgeArticle, badge.replace('signal.short', 'signal.shrt'), /signal\.shrt/],
    [badgeArticle, badge.replace('signal.short', 'sginal.short'), /sginal\.short/],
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
    'sys.color.primary.light', 'sys.shadow.level2.0', 'signal.ink.dark', 'ds.signal.short',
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
  test(`Только signal без sys и comp — ${themes.length ? 'тёмная тема' : 'токены не задают темы'}`, t => {
    const { path, write, run, handoff } = project(t);
    const ink = themes.length ? { $value: { dark: '#DDDDDD' } } : '#112233';
    write('tokens/paint.json', { signal: { $type: 'color', ink } });
    cpSync(path('core/docs/tokens'), path('docs/tokens'), { recursive: true });
    mkdirSync(path('resources'));
    write(index, `# Текст

В [токенах](../tokens.json) под корневым ключом найдите цвет \`signal.ink\`. [Справочник](tokens/README.md).

## Темы и ресурсы

${themes.length ? 'Доступна тёмная тема (`dark`).' : 'Токены не задают темы.'} Отдельных файлов нет.

## Единицы и измерение

Длины указывают в единицах макета при масштабе 100 %.

## Масштабирование

При масштабировании цвет сохраняется.
`);
    run('assemble', '.');
    const tokens = checkHandoff(handoff(), { topics: [], components: [], themes });
    assert.deepEqual(Object.keys(tokens.ds), ['signal']);
    assert.deepEqual(readToken(tokens, 'signal.ink'), ink.$value ?? ink);
  });
}

test('Удаление компонента заметно при сверке поставки, дубликат отклоняет сборщик', t => {
  const { cwd, path, read, run, handoff } = withBadge(t);
  const badge = 'tokens/comp/badge.json';
  const reference = read('tokens.json');
  renameSync(path(badge), path('saved.json'));
  run('assemble', '.');
  assert.throws(() => checkHandoff(handoff(), pair), /Состав компонентов/);
  renameSync(path('saved.json'), path(badge));
  run('assemble', '.');
  assert.equal(read('tokens.json'), reference);
  cpSync(path(badge), path('tokens/copy.json'));
  const failure = spawnSync(process.execPath, ['core/scripts/assemble.js', '.'], { cwd, encoding: 'utf8' });
  assert.equal(failure.status, 1);
  assert.match(failure.stderr, /comp\.badge\.fade.*повторно/);
  assert.equal(read('tokens.json'), reference);
  rmSync(path('tokens/copy.json'));
  run('assemble', '.');
  checkHandoff(handoff(), pair);
});
