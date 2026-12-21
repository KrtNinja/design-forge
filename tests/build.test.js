import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { customPalette, customScale } from './values.js';

function product(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'product-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  cpSync('core', join(cwd, 'core'), { recursive: true });
  mkdirSync(join(cwd, 'design'));
  const data = {
    colors: { palette: customPalette() },
    typography: customScale(),
    spacing: { 'ds.sys.measurement.space100': 6.5 },
    shape: { 'ds.sys.shape.corner.small': 3, 'ds.sys.shape.corner.medium': 5.5, 'ds.sys.shape.corner.large': 12 },
    elevation: { shadowScale: 0.75, keyOpacity: 24, ambientOpacity: 12, scrimOpacity: 28 },
  };
  const path = topic => join(cwd, 'design', topic + '.json');
  const write = topic => writeFileSync(path(topic), JSON.stringify(data[topic]));
  for (const topic of Object.keys(data)) write(topic);

  const run = (...args) => spawnSync(process.execPath, ['core/scripts/build.js', ...args], { cwd, encoding: 'utf8' });
  const result = () => readFileSync(join(cwd, 'tokens.json'), 'utf8');
  function build() {
    const { status, stderr } = run('design/', 'tokens.json');
    assert.equal(status, 0, stderr);
    return JSON.parse(result());
  }
  return { cwd, data, path, write, run, result, build };
}

test('В отдельной папке ядро собирает все группы по примеру из справочника токенов', t => {
  const { data, write, build } = product(t);
  const { light, dark } = data.colors.palette.themes;
  Object.assign(light, { primary: '#3451B2', 'on-primary': '#FFFFFF' });
  Object.assign(dark, { primary: '#BCC3FF', 'on-primary': '#152481' });
  write('colors');
  const label = { size: 14, 'line-height': 20, weight: 500, tracking: 0.1 };
  data.typography['ds.sys.typescale.label-large'] = { ...label, comment: 'Кнопка' };
  data.typography['ds.sys.typescale.emphasized.label-large'] = { ...label, weight: 700 };
  write('typography');

  const tokens = build();
  const sample = readFileSync('core/tokens/format.md', 'utf8').split('```json')[1].split('```')[0];
  assert.partialDeepStrictEqual(tokens, JSON.parse(sample));
  const { sys } = tokens.ds;
  assert.deepEqual(Object.keys(tokens), ['ds']);
  assert.deepEqual(Object.keys(tokens.ds), ['sys']);
  assert.deepEqual(Object.keys(sys), ['color', 'typescale', 'measurement', 'shape', 'elevation', 'shadow', 'opacity']);
  assert.deepEqual(sys.typescale['label-large'], label);
  assert.equal(sys.typescale.emphasized['body-medium'].tracking, 0.1255);
  assert.equal(Object.keys(sys.typescale).length, 16);
  assert.equal(Object.keys(sys.typescale.emphasized).length, 15);
  assert.equal(Object.keys(sys.measurement).length, 18);
  assert.deepEqual(sys.shape, { corner: { none: 0, small: 3, medium: 5.5, large: 12, full: null } });
  assert.equal(Object.keys(sys.elevation).length, 6);
  assert.deepEqual(Object.keys(sys.shadow), Object.keys(sys.elevation));
  assert.deepEqual(sys.shadow.level0, []);
  assert.deepEqual(sys.opacity, { scrim: 28 });
});

test('Для одной темы каждая роль сохраняет только её ключ, в том числе в проекте CommonJS', t => {
  const { cwd, data, write, build } = product(t);
  writeFileSync(join(cwd, 'package.json'), '{"type":"commonjs"}');
  for (const [name, values] of Object.entries(data.colors.palette.themes)) {
    data.colors.palette.themes = { [name]: values };
    write('colors');
    const { color } = build().ds.sys;
    assert.deepEqual(Object.keys(color).sort(), Object.keys(values).sort());
    for (const [role, hex] of Object.entries(values)) assert.deepEqual(color[role], { [name]: hex });
  }
});

test('Сборка повторяема вплоть до байта и не зависит от порядка ключей в исходных данных', t => {
  const { data, write, result, build } = product(t);
  build();
  const first = result();
  build();
  assert.equal(result(), first);
  const reverse = obj => Object.fromEntries(Object.entries(obj).reverse());
  const { palette } = data.colors;
  palette.themes.light = reverse(palette.themes.light);
  palette.themes = reverse(palette.themes);
  data.typography = reverse(data.typography);
  data.typography['ds.sys.typescale.body-medium'] = reverse(data.typography['ds.sys.typescale.body-medium']);
  write('colors');
  write('typography');
  build();
  assert.equal(result(), first);
});

test('Повторная сборка пересчитывает отступы и тени, сохраняя остальные значения', t => {
  const { data, write, build } = product(t);
  const before = build().ds.sys;
  data.spacing['ds.sys.measurement.space100'] = 7.25;
  data.elevation.shadowScale = 0.625;
  write('spacing');
  write('elevation');
  const after = build().ds.sys;
  assert.equal(after.measurement.space25, 1.8125);
  assert.equal(after.measurement.space150, 10.875);
  assert.equal(after.shadow.level2[1].blur, 3.75);
  assert.deepEqual(after, { ...before, measurement: after.measurement, shadow: after.shadow });
});

test('При пропуске файла, ошибке JSON или нарушении правила прежний результат сохраняется', t => {
  const { data, path, write, run, result, build } = product(t);
  build();
  const first = result();
  function fails(topic, reason) {
    const { status, stderr } = run('design', 'tokens.json');
    assert.equal(status, 1);
    assert.ok(stderr.includes(topic + '.json'), stderr);
    assert.match(stderr, reason);
    assert.equal(result(), first);
  }
  for (const topic of Object.keys(data)) {
    rmSync(path(topic));
    fails(topic, /не найден/);
    writeFileSync(path(topic), '{');
    fails(topic, /синтаксис JSON/);
    write(topic);
  }
  for (const [topic, change, reason] of [
    ['colors', item => { item.palette.themes.dark.primary = '#000000'; }, /dark · on-primary на primary/],
    ['typography', item => { item['ds.sys.typescale.body-medium'].weight = 900; }, /emphasized.body-medium.*weight/],
    ['spacing', item => { item['ds.sys.measurement.space100'] = 0; }, /space100/],
    ['shape', item => { item['ds.sys.shape.corner.large'] = 4; }, /large должен быть больше/],
    ['elevation', item => { item.scrimOpacity = 100; }, /scrimOpacity/],
  ]) {
    const invalid = structuredClone(data[topic]);
    change(invalid);
    writeFileSync(path(topic), JSON.stringify(invalid));
    fails(topic, reason);
    write(topic);
  }
  writeFileSync(path('spacing'), '{"ds.sys.measurement.space100":6,"ds.sys.measurement.space100":8}');
  fails('spacing', /повторяется/);
});

test('Команда объясняет ошибку пути, не затирает исходники и убирает временные файлы', t => {
  const { cwd, path, run } = product(t);
  const source = readFileSync(path('colors'), 'utf8');
  const files = readdirSync(cwd);
  for (const [args, reason] of [
    [['design'], /node core\/scripts\/build\.js design\/ tokens\.json/],
    [['missing', 'tokens.json'], /missing.*папк/],
    [['design', path('colors')], /исходного файла/],
    [['design', 'design'], /Не удалось записать design/],
    [['design', 'missing/tokens.json'], /Не удалось записать missing/],
  ]) {
    const { status, stderr } = run(...args);
    assert.equal(status, 1);
    assert.match(stderr, reason);
    assert.equal(readFileSync(path('colors'), 'utf8'), source);
    assert.deepEqual(readdirSync(cwd), files);
  }
});

test('Переход к родительской папке после символической ссылки сохраняет исходные данные', {
  skip: process.platform === 'win32',
}, t => {
  const { cwd, path, run, build, result } = product(t);
  mkdirSync(join(cwd, 'design', 'child'));
  symlinkSync('design/child', join(cwd, 'link'));
  writeFileSync(join(cwd, 'colors.json'), '{}');
  const original = readFileSync(path('colors'), 'utf8');
  const attempt = run('design', 'link/../colors.json');
  assert.equal(attempt.status, 1);
  assert.match(attempt.stderr, /исходного файла/);
  assert.equal(readFileSync(path('colors'), 'utf8'), original);

  const expected = build();
  const other = run('link/..', 'tokens.json');
  assert.equal(other.status, 0, other.stderr);
  assert.deepEqual(JSON.parse(result()), expected);
});
