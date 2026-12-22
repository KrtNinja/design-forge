import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import test from 'node:test';
import { scaleRules } from '../core/scripts/design.js';
import { checkDocs, checkHandoff, checkLinks, foundations } from './docs.js';
import { product, omitButton } from './product.js';
import { customPalette, customScale } from './values.js';

const spacing = scaleRules('spacing', 'ds');

test('Код, данные и документация ядра не ссылаются на REQUIREMENTS.md, example-design/, web/ и Storybook', () => {
  const violations = [];
  for (const entry of readdirSync('core', { recursive: true, withFileTypes: true })) {
    if (entry.isDirectory()) continue;
    const file = join(entry.parentPath, entry.name);
    const source = entry.isSymbolicLink() ? readlinkSync(file) : readFileSync(file, 'utf8');
    for (const [index, line] of source.split(/\r?\n/).entries()) {
      if (/\bexample(?:-design)?(?=[/\\"'`)>?#]|$)|\bweb[/\\]|\b(?:storybook|REQUIREMENTS\.md)\b|<!--\s*demo:/i.test(line)) {
        violations.push(`${file}:${index + 1} — ${line.trim()}`);
      }
    }
  }
  assert.equal(violations.length, 0, violations.join('\n'));
});

test('Токены из руководств по типографике и отступам есть в шкалах', () => {
  const type = customScale();
  const typography = readFileSync('core/foundations/typography/README.md', 'utf8');
  const pair = JSON.parse(typography.match(/```json\s+([\s\S]+?)```/)[1]);
  assert.equal(Object.keys(pair).length, 2);
  for (const id of Object.keys(pair)) assert.ok(type[id], id);
  for (const [, id] of typography.matchAll(/`(ds\.[^`]+)`/g)) assert.ok(type[id], id);

  const spaces = new Set(spacing.percentages.flatMap(n => [spacing.prefix + n, 'space' + n]));
  for (const root of ['core', 'core/docs']) {
    const distances = readFileSync(join(root, 'foundations/spacing/README.md'), 'utf8');
    for (const [, id] of distances.matchAll(/`(ds\.[^`]+|space\d+)`/g)) assert.ok(spaces.has(id), id);
  }
});

test('Документация ядра соблюдает правила названий, единиц измерения и указывает существующие команды', () => {
  const files = readdirSync('core', { recursive: true }).map(file => join('core', file));
  checkDocs(files);
});

test('Общее руководство ядра ведёт к README.md каждой основы', () => {
  const guide = readFileSync('core/README.md', 'utf8');
  for (const name of foundations) {
    const path = `foundations/${name}/README.md`;
    assert.ok(guide.includes(`](${path})`), path);
  }
});

test('Ссылки из руководств по созданию основ открываются внутри core/', () => {
  const root = resolve('core');
  const guides = readdirSync(root, { recursive: true })
    .filter(path => path.endsWith('.md') && !path.startsWith('docs' + sep));
  checkLinks(root, guides);
});

test('Для проверки JSON продукта достаточно одной папки core/', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'core-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  cpSync('core', join(cwd, 'core'), { recursive: true });
  rmSync(join(cwd, 'core/foundations/icons'), { recursive: true });

  function check(topic, value, error) {
    writeFileSync(join(cwd, 'product.json'), JSON.stringify(value));
    const args = ['core/scripts/check.js', topic, 'product.json'];
    const { status, stderr } = spawnSync(process.execPath, args, { cwd, encoding: 'utf8' });
    assert.equal(status, error ? 1 : 0, stderr);
    if (error) assert.match(stderr, error);
  }

  const shape = { 'ds.sys.shape.corner.small': 3, 'ds.sys.shape.corner.medium': 5, 'ds.sys.shape.corner.large': 9 };
  check('shape', shape);
  check('shape', { ...shape, 'ds.sys.shape.corner.small': 5 }, /medium должен быть больше .*small/);
  const depth = { shadowScale: 0.9, keyOpacity: 26, ambientOpacity: 14, scrimOpacity: 38 };
  check('elevation', depth);
  check('elevation', { ...depth, scrimOpacity: 100 }, /scrimOpacity/);
  const palette = customPalette();
  check('colors', { palette });
  palette.themes.dark.primary = palette.themes.dark['on-primary'];
  check('colors', { palette }, /dark · on-primary на primary/);
  const scale = customScale();
  check('typography', scale);
  delete scale['ds.sys.typescale.emphasized.label-large'];
  check('typography', scale, /emphasized.label-large/);
  check('spacing', { 'ds.sys.measurement.space100': 6.5 });
  check('spacing', { 'ds.sys.measurement.space100': 0 }, /space100/);
});

function handoff(t, cwd) {
  const root = mkdtempSync(join(tmpdir(), 'handoff-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  cpSync(join(cwd, 'core/docs'), join(root, 'docs'), { recursive: true });
  omitButton(root);
  cpSync(join(cwd, 'tokens.json'), join(root, 'tokens.json'));
  return root;
}

test('Все семь статей и справочник доступны без ядра после переноса шаблонов', t => {
  const { cwd, build } = product(t);
  build();
  checkHandoff(handoff(t, cwd));
});

test('Проверка отклоняет ссылки на скрипты ядра и существующие файлы за пределами передачи', t => {
  const root = mkdtempSync(join(tmpdir(), 'docs-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const path = 'README.md';
  for (const text of [
    '[ссылка](scripts/check.js)',
    '[ссылка][скрипт]\n\n[скрипт]: scripts/check.js',
    '[ссылка](../)',
    '<a href = "../scripts/check.js">Проверить</a>',
    '<a href=../scripts/check.js>Проверить</a>',
    '[код](https://github.com/KrtNinja/design-forge/blob/main/core/scripts/check.js)',
  ]) {
    writeFileSync(join(root, path), text);
    assert.throws(() => checkLinks(root, [path], { portable: true }), { code: 'ERR_ASSERTION' }, text);
  }
});

for (const names of [['light', 'dark'], ['dark'], ['light']]) {
  test(`По статьям без ядра находятся отступ и цвет для тем ${names.join(', ')}`, t => {
    const { cwd, data, write, build } = product(t);
    const { palette } = data.colors;
    const { light, dark } = palette.themes;
    Object.assign(light, { primary: '#324887', 'on-primary': '#F7F9FF' });
    Object.assign(dark, { primary: '#B3C9FE', 'on-primary': '#102152' });
    palette.themes = Object.fromEntries(names.map(name => [name, palette.themes[name]]));
    write('colors');
    build();

    const root = handoff(t, cwd);
    const tokens = JSON.parse(readFileSync(join(root, 'tokens.json'), 'utf8'));
    const guide = name => readFileSync(join(root, 'docs/foundations', name, 'README.md'), 'utf8');
    const lookup = path => path.split('.').reduce((value, key) => value[key], tokens);

    const distance = 'ds.sys.measurement.space150';
    assert.ok(guide('spacing').includes('`' + distance + '`'));
    assert.equal(lookup(distance), 9.75);
    const colors = guide('colors');
    assert.ok(colors.includes('](color-roles.md)'));
    assert.ok(colors.includes('`ds.sys.color.primary`'));
    assert.deepEqual(Object.keys(tokens.ds.sys.color.primary).sort(), names.toSorted());

    const table = colors.split(/\r?\n\r?\n/).find(block => /^\| *Кнопка *\|/.test(block));
    assert.ok(table, 'Таблица цветов кнопки');
    const [header, separator, background, text] = table.split(/\r?\n/)
      .map(row => row.split('|').slice(1, -1).map(cell => cell.trim()));
    assert.deepEqual(header, ['Кнопка', 'Светлая тема (`light`)', 'Тёмная тема (`dark`)']);
    assert.equal(separator.length, header.length);
    for (const cell of separator) assert.match(cell, /^:?-+:?$/);
    assert.equal(background[0], 'Фон');
    assert.equal(text[0], 'Текст');
    for (const name of names) {
      const column = name === 'light' ? 1 : 2;
      const paths = [background[column], text[column]].map(cell => cell.match(/^`([^`]+)`$/)?.[1]);
      assert.deepEqual(paths, [`ds.sys.color.primary.${name}`, `ds.sys.color.on-primary.${name}`]);
      const expected = palette.themes[name];
      assert.deepEqual(paths.map(lookup), [expected.primary, expected['on-primary']], name);
    }
  });
}
