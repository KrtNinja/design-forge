import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { checks } from '../core/scripts/design.js';
import { customPalette } from './values.js';

function project(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'palette-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  cpSync('core', join(cwd, 'core'), { recursive: true });
  return cwd;
}

function run(cwd, ...args) {
  return spawnSync(process.execPath, ['core/foundations/colors/scripts/palette.js', ...args], { cwd, encoding: 'utf8' });
}

test('init создаёт заготовку обеих тем, которую после заполнения принимает check.js', t => {
  const cwd = project(t);
  const path = 'мои цвета/набор/colors.json';
  const file = join(cwd, path);
  const result = run(cwd, 'init', path);
  assert.equal(result.status, 0, result.stderr);
  const data = JSON.parse(readFileSync(file, 'utf8'));
  const { palette } = data;
  assert.equal(palette.description, '');
  assert.deepEqual(Object.keys(palette.themes), ['light', 'dark']);
  const empty = spawnSync(process.execPath, ['core/scripts/check.js', 'colors', path], { cwd, encoding: 'utf8' });
  assert.equal(empty.status, 1);
  assert.match(empty.stderr, /Заполните palette\.description/);

  const values = customPalette();
  palette.description = values.description;
  for (const [name, colors] of Object.entries(palette.themes)) {
    assert.deepEqual(Object.keys(colors).sort(), Object.keys(values.themes[name]).sort());
    for (const role of Object.keys(colors)) {
      assert.equal(colors[role], '');
      colors[role] = values.themes[name][role];
    }
  }
  writeFileSync(file, JSON.stringify(data));
  const check = spawnSync(process.execPath, ['core/scripts/check.js', 'colors', path], { cwd, encoding: 'utf8' });
  assert.equal(check.status, 0, check.stderr);
});

test('Проверка палитры указывает, какое поле заполнить или убрать', () => {
  const palette = customPalette();
  for (const [data, reason] of [
    [{}, /объект palette/],
    [{ palette: [] }, /объект palette/],
    [{ palette: { themes: palette.themes } }, /Заполните palette\.description/],
    [{ palette: { ...palette, description: '   ' } }, /Заполните palette\.description/],
    [{ palette: { ...palette, description: 1 } }, /palette\.description/],
    [{ palette: { description: palette.description } }, /объект palette\.themes/],
    [{ palette: { ...palette, themes: null } }, /объект palette\.themes/],
    [{ palette: { ...palette, themes: [] } }, /объект palette\.themes/],
    [{ palette, version: 1 }, /Уберите лишнее поле version из корня/],
    [{ palette: { ...palette, version: 1 } }, /Уберите лишнее поле palette\.version/],
  ]) {
    assert.throws(() => checks.colors(JSON.stringify(data)), reason);
  }
});

test('Проверка указывает путь к повторному ключу на каждом уровне палитры', () => {
  const source = JSON.stringify({ palette: customPalette() });
  // В каждом случае последнее значение корректно, поэтому одного JSON.parse недостаточно.
  for (const [key, extra, path] of [
    ['palette', '"palette":{},', 'palette'],
    ['description', '"description":"Другое описание",', 'palette.description'],
    ['themes', '"themes":{},', 'palette.themes'],
    ['light', '"light":{},', 'palette.themes.light'],
    ['dark', '"dark":{},', 'palette.themes.dark'],
    ['primary', '"primary":"#FFFFFF",', 'palette.themes.light.primary'],
    ['primary', String.raw`"pr\u0069mary" : "#101010",`, 'palette.themes.light.primary'],
  ]) {
    const invalid = source.replace(`"${key}":`, `${extra}"${key}":`);
    assert.throws(() => checks.colors(invalid), { message: `Ключ ${path} повторяется` });
  }
});

test('Одинаковые роли в разных темах и похожий на JSON текст описания допустимы', () => {
  const palette = customPalette();
  palette.description = 'Пример {"primary": "цвет"} и "themes": { }';
  const { themes } = checks.colors(JSON.stringify({ palette }, null, 2));
  assert.deepEqual(themes.map(theme => theme.colors), [palette.themes.light, palette.themes.dark]);
});

test('check.js отклоняет повтор роли в тёмной теме и сохраняет исходный файл', t => {
  const cwd = project(t);
  const file = join(cwd, 'colors.json');
  const source = JSON.stringify({ palette: customPalette() })
    .replace('"dark":{', '"dark":{\n  "primary": "#000000",');
  writeFileSync(file, source);
  const result = spawnSync(process.execPath, ['core/scripts/check.js', 'colors', 'colors.json'], { cwd, encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /palette\.themes\.dark\.primary повторяется/);
  assert.equal(readFileSync(file, 'utf8'), source);
});

test('init сохраняет существующий файл и сообщает, какой путь занят', t => {
  const cwd = project(t);
  const file = join(cwd, 'colors.json');
  writeFileSync(file, 'Данные продукта');
  const result = run(cwd, 'init', 'colors.json');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /colors\.json.*уже существует/);
  assert.equal(readFileSync(file, 'utf8'), 'Данные продукта');
});

test('init берёт роли из проверяемых сочетаний и unpaired, а не весь справочник', t => {
  const cwd = project(t);
  const dir = join(cwd, 'core/foundations/colors/rules');
  const roles = join(dir, 'color-roles.json');
  const rules = join(dir, 'colors.rules.json');
  const groups = JSON.parse(readFileSync(roles, 'utf8'));
  const config = JSON.parse(readFileSync(rules, 'utf8'));
  groups.effects.pending = 'Роль на согласовании';
  groups.effects.glow = 'Свечение';
  config.unpaired.push('glow');
  writeFileSync(roles, JSON.stringify(groups));
  writeFileSync(rules, JSON.stringify(config));
  const result = run(cwd, 'init', 'colors.json');
  assert.equal(result.status, 0, result.stderr);
  const { palette } = JSON.parse(readFileSync(join(cwd, 'colors.json'), 'utf8'));
  for (const theme of Object.values(palette.themes)) {
    assert.equal(theme.glow, '');
    assert.ok(!Object.hasOwn(theme, 'pending'));
  }
});

test('match показывает исходный и предложенный контраст, сохраняет цвет надписи и файлы', t => {
  const cwd = project(t);
  const file = join(cwd, 'colors.json');
  const saved = JSON.stringify({ palette: customPalette() });
  writeFileSync(file, saved);
  const result = run(cwd, 'match', '#557EDD', '#FFFFFF');
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Исходная заливка\s+#557EDD\s+3,88:1/);
  assert.match(result.stdout, /Подобранная заливка\s+#4D72D3\s+4,503:1/);
  assert.match(result.stdout, /Цвет надписи\s+#FFFFFF/);
  assert.equal(readFileSync(file, 'utf8'), saved);
  assert.deepEqual(readdirSync(cwd).sort(), ['colors.json', 'core']);
});

test('match оставляет подходящую пару и учитывает порог primary из правил проекта', t => {
  const cwd = project(t);
  const file = join(cwd, 'core/foundations/colors/rules/colors.rules.json');
  const rules = JSON.parse(readFileSync(file, 'utf8'));
  rules.pairs.primary.contrast = 'largeText';
  writeFileSync(file, JSON.stringify(rules));
  const result = run(cwd, 'match', '#557edd', '#ffffff');
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /#557edd\s+3,88:1/);
  assert.match(result.stdout, /Контраст достаточен/);
  assert.doesNotMatch(result.stdout, /Подобранная заливка/);
});

test('Ошибки команды, числа аргументов и формата цветов не создают файлов', t => {
  const cwd = project(t);
  for (const args of [[], ['other'], ['init'], ['init', 'file', 'extra'], ['match', '#000000'],
    ['match', '#000000', '#FFFFFF', 'extra']]) {
    const result = run(cwd, ...args);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /palette\.js init/);
    assert.match(result.stderr, /palette\.js match/);
  }
  for (const [fill, text] of [['#123', '#000000'], ['#000000', '#FFFFFF80']]) {
    const result = run(cwd, 'match', fill, text);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /#RRGGBB/);
  }
  assert.deepEqual(readdirSync(cwd), ['core']);
});
