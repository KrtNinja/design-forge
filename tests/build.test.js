import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { product } from './product.js';

test('В отдельной папке build.js сохраняет значения всех групп прежнего формата', t => {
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
  const { sys } = tokens.ds;
  assert.deepEqual(Object.keys(tokens), ['ds']);
  assert.deepEqual(Object.keys(tokens.ds), ['sys']);
  assert.deepEqual(Object.keys(sys), ['color', 'typescale', 'measurement', 'shape', 'elevation', 'shadow', 'opacity']);
  assert.deepEqual(sys.color.primary, { light: light.primary, dark: dark.primary });
  assert.deepEqual(sys.color['on-primary'], { light: light['on-primary'], dark: dark['on-primary'] });
  assert.deepEqual(sys.typescale['label-large'], label);
  assert.deepEqual(sys.typescale.emphasized['label-large'], { ...label, weight: 700 });
  assert.partialDeepStrictEqual(sys.measurement, { space50: 3.25, space100: 6.5, space150: 9.75 });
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

test('Сборка в отдельный файл повторяет эталон, сохраняя документацию и ресурсы', t => {
  const { cwd, build, run } = product(t);
  cpSync(join(cwd, 'core/docs'), join(cwd, 'docs'), { recursive: true });
  for (const folder of ['icons', 'fonts']) mkdirSync(join(cwd, 'resources', folder), { recursive: true });
  writeFileSync(join(cwd, 'resources/icons/mark.svg'), '<svg/>');
  writeFileSync(join(cwd, 'resources/fonts/text.ttf'), Buffer.from([0, 1, 0, 0]));
  const snapshot = () => ['docs', 'resources'].flatMap(dir =>
    readdirSync(join(cwd, dir), { recursive: true, withFileTypes: true })
      .filter(file => file.isFile()).map(file => {
        const path = join(file.parentPath, file.name);
        return [path, readFileSync(path)];
      }));
  const files = snapshot();
  build();
  const reference = readFileSync(join(cwd, 'tokens.json'));
  const { status, stderr } = run('foundations', 'repeat.json');
  assert.equal(status, 0, stderr);
  for (const file of ['repeat.json', 'tokens.json']) assert.deepEqual(readFileSync(join(cwd, file)), reference);
  assert.deepEqual(snapshot(), files);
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
    const { status, stderr } = run('foundations', 'tokens.json');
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

test('Проверка и сборка отклоняют повторы стилей и их параметров, сохраняя эталон', t => {
  const { cwd, build, path, result, run } = product(t);
  build();
  const original = result();
  const file = path('typography');
  const source = readFileSync(file, 'utf8');
  const id = 'ds.sys.typescale.body-medium';
  for (const [invalid, key] of [
    [source.replace(`"${id}":`, `"${id}":{"size":-1},"${id}":`), id],
    [source.replace(`"${id}":{`, `"${id}":{"s\\u0069ze":-1,`), id + '.size'],
  ]) {
    writeFileSync(file, invalid);
    const check = spawnSync(process.execPath, ['core/scripts/check.js', 'typography', file], { cwd, encoding: 'utf8' });
    for (const { status, stderr } of [check, run('foundations', 'tokens.json')]) {
      assert.equal(status, 1);
      assert.ok(stderr.includes(`${key} повторяется`), stderr);
    }
    assert.equal(result(), original);
  }
});

test('Повтор роли в colors.json останавливает сборку и сохраняет прежний tokens.json', t => {
  const { build, path, result, run } = product(t);
  build();
  const original = result();
  const colors = readFileSync(path('colors'), 'utf8');
  writeFileSync(path('colors'), colors.replace('"shadow":', '"primary":"#DDEEFF","shadow":'));
  const { status, stderr } = run('foundations', 'tokens.json');
  assert.equal(status, 1);
  assert.match(stderr, /colors\.json.*palette\.themes\.light\.primary повторяется/);
  assert.equal(result(), original);
});

test('Команда объясняет ошибку пути, не затирает исходники и убирает временные файлы', t => {
  const { cwd, path, run } = product(t);
  const source = readFileSync(path('colors'), 'utf8');
  const files = readdirSync(cwd);
  for (const [args, reason] of [
    [['foundations'], /node core\/scripts\/build\.js foundations\/ tokens\.json/],
    [['missing', 'tokens.json'], /missing.*папк/],
    [['foundations', path('colors')], /исходного файла/],
    [['foundations', 'foundations'], /Не удалось записать foundations/],
    [['foundations', 'missing/tokens.json'], /Не удалось записать missing/],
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
  mkdirSync(join(cwd, 'foundations', 'child'));
  symlinkSync('foundations/child', join(cwd, 'link'));
  writeFileSync(join(cwd, 'colors.json'), '{}');
  const original = readFileSync(path('colors'), 'utf8');
  const attempt = run('foundations', 'link/../colors.json');
  assert.equal(attempt.status, 1);
  assert.match(attempt.stderr, /исходного файла/);
  assert.equal(readFileSync(path('colors'), 'utf8'), original);

  const expected = build();
  const other = run('link/..', 'tokens.json');
  assert.equal(other.status, 0, other.stderr);
  assert.deepEqual(JSON.parse(result()), expected);
});

test('Проверка и сборка сообщают об ошибках в каждой теме и сохраняют палитру и токены', t => {
  const { cwd, data, write, path, build, result, run } = product(t);
  const { palette } = data.colors;
  const { light, dark } = palette.themes;
  const check = () => spawnSync(process.execPath, ['core/scripts/check.js', 'colors', path('colors')], { cwd, encoding: 'utf8' });
  for (const themes of [{ light }, { dark }, { light, dark }]) {
    palette.themes = structuredClone(themes);
    write('colors');
    const valid = check();
    assert.equal(valid.status, 0, valid.stderr);
    build();
    const previous = result();
    const errors = [];
    for (const [theme, colors] of Object.entries(palette.themes)) {
      colors['surface-bright'] = '#F0F0F0';
      colors.caption = '#767676';
      colors.focus = '#949494';
      errors.push(`${theme} · caption на surface-bright — 3,99:1, минимум 4,5:1`,
        `${theme} · focus на surface-bright — 2,66:1, минимум 3:1`);
    }
    write('colors');
    const source = readFileSync(path('colors'));
    for (const command of [check, () => run('foundations', 'tokens.json')]) {
      const { status, stderr } = command();
      assert.equal(status, 1, stderr);
      for (const error of errors) assert.ok(stderr.includes(error), stderr);
      assert.deepEqual(readFileSync(path('colors')), source);
      assert.equal(result(), previous);
    }
  }
});
