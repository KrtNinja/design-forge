import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import spacing from '../core/foundations/spacing/rules/spacing.rules.json' with { type: 'json' };
import { foundations } from '../core/scripts/design.js';
import { parameters } from './values.js';

function project(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'foundations-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const path = name => join(cwd, name);
  cpSync('core', path('core'), {
    recursive: true,
    filter: file => !file.endsWith('.md') && !['docs', 'components', 'foundations/icons'].some(dir => file === join('core', dir)),
  });
  const input = path('foundations');
  const output = path('tokens/generated');
  const write = (name, value) => {
    mkdirSync(input, { recursive: true });
    writeFileSync(join(input, name + '.json'), typeof value === 'string' ? value : JSON.stringify(value));
  };
  const read = name => JSON.parse(readFileSync(join(output, name + '.json'), 'utf8'));
  const run = (...args) => spawnSync(process.execPath, args, { cwd, encoding: 'utf8' });
  const generate = (...args) => run('core/scripts/generate.js', '.', ...args);
  const check = (...args) => run('core/scripts/check.js', ...args);
  function simulate(code, ...args) {
    writeFileSync(path('fail.mjs'), `
      import fs from 'node:fs';
      import { basename, join } from 'node:path';
      import { syncBuiltinESMExports } from 'node:module';
      ${code}
      syncBuiltinESMExports();
    `);
    return run('--import', './fail.mjs', 'core/scripts/generate.js', '.', ...args);
  }
  return { path, input, output, write, read, run, generate, check, simulate };
}

function success({ status, stderr, stdout }) {
  assert.equal(status, 0, stderr);
  return stdout;
}

function failure({ status, stderr, stdout }, pattern) {
  assert.equal(status, 1, stderr);
  assert.equal(stdout, '');
  assert.match(stderr, pattern);
  return stderr;
}

function contents(folder) {
  return Object.fromEntries(readdirSync(folder).map(name => [name, readFileSync(join(folder, name))]));
}

test('В отдельной копии ядра любая основа работает одна, без настройки префикса и прочих данных', t => {
  const { path, input, output, write, generate, check, read } = project(t);
  const data = parameters();
  writeFileSync(path('.designconfig.json'), '{');
  for (const [name, values] of Object.entries(data)) {
    write(name, values);
    const before = contents(input);
    success(check('foundations/' + name + '.json'));
    success(check('foundations/'));
    success(generate());
    assert.deepEqual(contents(input), before);
    assert.deepEqual(readdirSync(output), [name + '.json']);
    assert.deepEqual(Object.keys(read(name)), ['sys']);
    rmSync(join(input, name + '.json'));
  }
  assert.equal(readFileSync(path('.designconfig.json'), 'utf8'), '{');
});

test('Сборка шести основ повторяется побайтно без параметров и генераторов', t => {
  const { path, input, output, write, generate, run } = project(t);
  for (const [name, values] of Object.entries(parameters())) write(name, values);
  success(generate());
  const before = contents(output);
  const assemble = (...args) => run('core/scripts/assemble.js', '.', ...args);
  success(assemble());
  const original = readFileSync(path('tokens.json'), 'utf8');
  const { ds: { sys } } = JSON.parse(original);
  assert.equal(sys.measurement.space150, 9.75);
  assert.equal(sys.shadow.level2.$value[1].color, '{ds.sys.color.shadow}');
  assert.equal(sys.typescale.emphasized['body-large'].$value.tracking, 0);
  assert.equal(sys.shape.corner.full, 'full');
  assert.equal(sys.state.hover.$type, 'opacity');
  assert.equal(sys.color.primary.$value.dark, '#EEEEEE');
  rmSync(input, { recursive: true });
  rmSync(path('core/foundations'), { recursive: true });
  rmSync(path('core/scripts/generate.js'));
  success(assemble('--output', 'repeat.json'));
  assert.equal(readFileSync(path('repeat.json'), 'utf8'), original);
  assert.deepEqual(contents(output), before);
});

test('Тени можно собрать без палитры, добавив недостающий цвет вручную', t => {
  const { path, write, generate, run } = project(t);
  write('elevation', parameters().elevation);
  success(generate());
  const assemble = () => run('core/scripts/assemble.js', '.');
  failure(assemble(), /elevation.json.*sys.shadow.level1\[0\].color.*sys.color.shadow/);
  writeFileSync(path('tokens/own.json'), '{"sys":{"color":{"$type":"color","shadow":"#000000"}}}');
  success(assemble());
  const { ds } = JSON.parse(readFileSync(path('tokens.json'), 'utf8'));
  assert.equal(ds.sys.shadow.level1.$value[0].color, '{ds.sys.color.shadow}');
});

test('Все 63 непустых сочетания основ дают те же файлы, что и полный набор', t => {
  const { input, output, write, generate } = project(t);
  const data = parameters();
  const names = Object.keys(data);
  for (const name of names) write(name, data[name]);
  success(generate());
  const full = contents(output);
  assert.deepEqual(Object.keys(full).sort(), names.map(name => name + '.json').sort());

  // Каждый бит задаёт присутствие одной основы. Полный набор уже проверен.
  for (let mask = 1; mask < 2 ** names.length - 1; mask++) {
    const expected = {};
    for (const [index, name] of names.entries()) {
      const file = name + '.json';
      if (mask & (1 << index)) {
        write(name, data[name]);
        expected[file] = full[file];
      } else {
        rmSync(join(input, file), { force: true });
      }
    }
    success(generate());
    assert.deepEqual(contents(output), expected, Object.keys(expected).join(', '));
  }
});

test('Проверки не пишут файлы, --show выводит шкалу без префикса, ошибки видны по всем файлам', t => {
  const { path, input, output, write, check, generate } = project(t);
  write('spacing', { space100: 6.5 });
  const before = contents(input);
  const lines = success(check('foundations/spacing.json', '--show')).trim().split('\n');
  assert.equal(lines.length, 19);
  assert.ok(lines.includes('sys.measurement.space150 9.75'));
  assert.ok(lines.slice(0, -1).every(line => line.startsWith('sys.measurement.space')));
  success(check('foundations/'));
  assert.deepEqual(contents(input), before);
  assert.equal(existsSync(path('tokens')), false);
  assert.equal(existsSync(path('tokens.json')), false);

  // Повторная проверка не должна перезаписать ни поставку, ни результат прошлой генерации.
  success(generate());
  const previous = contents(output);
  const delivery = JSON.stringify({ product: { sys: { measurement: { space100: 8 } } } });
  writeFileSync(path('tokens.json'), delivery);
  write('spacing', { space100: 9 });
  function unchanged() {
    assert.equal(readFileSync(path('tokens.json'), 'utf8'), delivery);
    assert.deepEqual(contents(output), previous);
  }
  for (const args of [['foundations/spacing.json'], ['foundations/spacing.json', '--show'], ['foundations/']]) {
    success(check(...args));
    unchanged();
  }

  write('spacing', '{"space100":2,"space100":3}');
  write('shape', { small: 2, medium: 2, large: 8 });
  write('custom', {});
  write('state', '{');
  const invalid = contents(input);
  for (const command of [() => check('foundations/'), generate]) {
    const errors = failure(command(), /custom.json.*неизвестная основа/);
    assert.match(errors, /spacing.json.*space100 повторяется/);
    assert.match(errors, /shape.json.*medium должен быть больше/);
    assert.match(errors, /state.json.*синтаксис JSON/);
    assert.deepEqual(contents(input), invalid);
    unchanged();
  }
  failure(check('foundations/spacing.json', '--show'), /повторяется/);
  failure(check('foundations/shape.json', '--show'), /check.js/);
  unchanged();
});

test('Группы имеют типы, составные значения сохраняют темы, стили и порядок слоёв', t => {
  const { write, read, generate } = project(t);
  const data = parameters();
  for (const [name, values] of Object.entries(data)) write(name, values);
  success(generate());
  const { measurement } = read('spacing').sys;
  const expected = { $type: 'dimension' };
  assert.equal(spacing.percentages.length, 18);
  for (const percent of spacing.percentages) expected['space' + percent] = data.spacing.space100 * percent / 100;
  assert.deepEqual(measurement, expected);
  assert.deepEqual(read('shape').sys.shape.corner, {
    $type: 'radius', none: 0, small: 3, medium: 5.5, large: 12, full: 'full',
  });
  const { typescale } = read('typography').sys;
  assert.equal(typescale.$type, 'typography');
  assert.equal(Object.keys(typescale).length, 17);
  assert.equal(Object.keys(typescale.emphasized).length, 15);
  for (const [key, { size, 'line-height': line, weight, tracking, emphasized }] of Object.entries(data.typography)) {
    const base = { size, 'line-height': line, weight, tracking };
    assert.deepEqual(typescale[key], { $value: base });
    assert.deepEqual(typescale.emphasized[key], {
      $value: { ...base, weight: emphasized.weight, tracking: emphasized.tracking ?? tracking },
    });
  }
  const { color } = read('colors').sys;
  const { light, dark } = data.colors.palette.themes;
  const palette = { $type: 'color' };
  for (const role of Object.keys(light)) palette[role] = { $value: { light: light[role], dark: dark[role] } };
  assert.deepEqual(color, palette);
  const { shadow, elevation, opacity } = read('elevation').sys;
  assert.equal(elevation.$type, 'dimension');
  assert.equal(elevation.level5, 12);
  assert.deepEqual(opacity, { $type: 'opacity', scrim: 28 });
  assert.equal(shadow.$type, 'shadow');
  assert.deepEqual(shadow.level0, { $value: [] });
  for (let level = 1; level <= 5; level++) {
    const layers = shadow['level' + level].$value;
    assert.deepEqual(layers.map(layer => layer.opacity), [0, 100]);
    for (const layer of layers) assert.equal(layer.color, '{sys.color.shadow}');
  }
  assert.equal(shadow.level2.$value[1].blur, 7.5);
  const { state } = read('state').sys;
  for (const [name, values] of Object.entries(data.state.state)) {
    assert.deepEqual(state[name], { $type: name === 'focus-indicator' ? 'dimension' : 'opacity', ...values });
  }
});

test('Перестановки файлов и вложенных ключей и смена префикса сохраняют результат побайтно', t => {
  const { path, input, output, write, generate } = project(t);
  const data = parameters();
  const reverse = value => value && typeof value === 'object'
    ? Object.fromEntries(Object.entries(value).reverse().map(([key, child]) => [key, reverse(child)])) : value;
  for (const [name, values] of Object.entries(data)) write(name, values);
  success(generate());
  const before = contents(output);
  rmSync(input, { recursive: true });
  for (const [name, values] of Object.entries(reverse(data))) write(name, values);
  for (const prefix of ['alpha', 'beta']) {
    writeFileSync(path('.designconfig.json'), JSON.stringify({ prefix }));
    success(generate());
    assert.deepEqual(contents(output), before);
  }
});

test('Общая проверка отклоняет ключи с префиксом, ошибки пар, диапазонов и контраста', () => {
  const data = parameters();
  const parse = (name, values) => foundations[name](JSON.stringify(values));
  const { typography, colors, elevation, state } = data;
  const base = typography['body-medium'];
  for (const [change, problem] of [
    [{ color: 'red' }, /color/], [{ size: 0 }, /size/], [{ size: 17 }, /меньше/],
    [{ tracking: null }, /tracking/], [{ 'line-height': 12 }, /line-height/],
    [{ emphasized: undefined }, /emphasized/], [{ emphasized: {} }, /weight/],
    [{ emphasized: { weight: 400 } }, /weight/], [{ emphasized: { weight: 1001 } }, /weight/],
    [{ emphasized: { weight: 500, tracking: null } }, /tracking/],
    [{ emphasized: { weight: 500, trackng: 0 } }, /body-medium\.emphasized\.trackng.*weight.*tracking.*comment/],
    [{ emphasized: { weight: 500, size: 14 } }, /size/],
    [{ emphasized: { weight: 500, 'line-height': 20 } }, /line-height/],
    [{ emphasized: { weight: 500, unknown: 1 } }, /unknown/],
  ]) {
    assert.throws(() => parse('typography', { ...typography, 'body-medium': { ...base, ...change } }), problem);
  }
  const { 'body-medium': removed, ...rest } = typography;
  assert.throws(() => parse('typography', rest), /body-medium/);
  assert.throws(() => parse('typography', { ...rest, 'body-meduim': removed }), /\sbody-medium\b/);
  for (const size of [0, -1]) {
    const small = { ...typography['body-small'], size };
    assert.throws(() => parse('typography', { ...typography, 'body-small': small }), /body-small.*size.*больше нуля/);
  }
  assert.throws(() => parse('typography', { ...typography, extra: base }), /extra/);
  assert.throws(() => parse('typography', { 'ds.sys.typescale.body-medium': base }), /короткое имя/);
  assert.throws(() => parse('shape', { 'ds.sys.shape.corner.small': 1 }), /small/);
  assert.throws(() => parse('spacing', { 'ds.sys.measurement.space100': 1 }), /space100/);
  for (const [key, value] of [['shadowScale', 0], ['ambientOpacity', -1], ['keyOpacity', 101], ['scrimOpacity', 100]]) {
    assert.throws(() => parse('elevation', { ...elevation, [key]: value }), new RegExp(key));
  }
  for (const [name, field, value] of [
    ['hover', 'state-layer-opacity', 0], ['pressed', 'state-layer-opacity', 100],
    ['focus-indicator', 'thickness', 0], ['focus-indicator', 'outer-offset', -1],
  ]) {
    const copy = structuredClone(state);
    copy.state[name][field] = value;
    assert.throws(() => parse('state', copy), new RegExp(field));
  }
  for (const [name, theme] of Object.entries(colors.palette.themes)) {
    colors.palette.themes = { [name]: theme };
    const { color } = parse('colors', colors);
    assert.equal(Object.keys(color).length, Object.keys(theme).length + 1);
    for (const [role, hex] of Object.entries(theme)) assert.deepEqual(color[role], { $value: { [name]: hex } });
    theme.primary = theme['on-primary'];
    assert.throws(() => parse('colors', colors), new RegExp(name + ' · on-primary на primary'));
  }
});

test('При неверном числе в стиле указано только ошибочное поле исходного файла', () => {
  for (const field of ['size', 'line-height', 'weight', 'tracking', 'emphasized.weight', 'emphasized.tracking']) {
    const { typography } = parameters();
    const pair = typography['body-medium'];
    const style = field.startsWith('emphasized.') ? pair.emphasized : pair;
    style[field.split('.').at(-1)] = '0';
    assert.throws(() => foundations.typography(JSON.stringify(typography)), {
      message: `body-medium.${field} — укажите число`,
    });
  }
});

test('Замена удаляет только устаревшие результаты. Пустой и ошибочный ввод требуют явного исправления', t => {
  const { path, input, output, write, generate, check } = project(t);
  const originals = ['tokens/sys/own.json', 'tokens/comp/nested/custom.json', 'tokens.json', 'docs/article.md', 'resources/icon.svg'];
  for (const folder of ['tokens/sys', 'tokens/comp/nested', 'docs', 'resources']) mkdirSync(path(folder), { recursive: true });
  for (const file of originals) writeFileSync(path(file), 'исходник ' + file);
  const { spacing, shape } = parameters();
  write('spacing', spacing);
  write('shape', shape);
  success(generate());
  writeFileSync(join(output, 'spacing.json'), 'изменённый результат');
  rmSync(join(input, 'shape.json'));
  success(generate());
  assert.deepEqual(readdirSync(output), ['spacing.json']);
  const before = contents(output);
  write('spacing', { space100: 0 });
  for (const [reason, remove] of [[/space100/], [/хотя бы/, 'spacing.json'], [/не найдена/, '.']]) {
    if (remove) rmSync(join(input, remove), { recursive: true });
    failure(check('foundations/'), reason);
    failure(generate(), reason);
    assert.deepEqual(contents(output), before);
  }
  success(generate('--clean'));
  success(generate('--clean'));
  assert.equal(existsSync(output), false);
  for (const file of originals) assert.equal(readFileSync(path(file), 'utf8'), 'исходник ' + file);
});

test('Генерация и очистка останавливаются на посторонних файлах и папках', t => {
  const { output, write, generate } = project(t);
  write('spacing', { space100: 6.5 });
  success(generate());
  const original = readFileSync(join(output, 'spacing.json'));
  write('spacing', { space100: 9 });
  for (const name of ['extra.json', '.keep', 'nested']) {
    const file = join(output, name);
    if (name === 'nested') mkdirSync(file);
    else writeFileSync(file, 'Мои данные');
    for (const args of [[], ['--clean']]) {
      failure(generate(...args), /посторонний/);
      assert.deepEqual(readFileSync(join(output, 'spacing.json')), original);
      assert.ok(existsSync(file));
    }
    rmSync(file, { recursive: true });
  }
});

test('Ссылки на чужие папки, исходники или результат не дают заменить или удалить данные', {
  skip: process.platform === 'win32',
}, t => {
  const { path, input, output, write, generate } = project(t);
  write('spacing', { space100: 6.5 });
  const original = contents(input);
  const bothFail = () => {
    for (const args of [[], ['--clean']]) failure(generate(...args), /ссылк|исходн/);
    assert.deepEqual(contents(input), original);
  };
  symlinkSync(input, path('tokens'));
  bothFail();
  rmSync(path('tokens'));
  mkdirSync(path('tokens'));
  symlinkSync(input, output);
  bothFail();
  rmSync(output);
  mkdirSync(output);
  symlinkSync(join(input, 'spacing.json'), join(output, 'spacing.json'));
  bothFail();
  rmSync(output, { recursive: true });
  cpSync(input, output, { recursive: true });
  rmSync(input, { recursive: true });
  symlinkSync(output, input);
  bothFail();
  rmSync(input);
  mkdirSync(input);
  symlinkSync(join(output, 'spacing.json'), join(input, 'spacing.json'));
  bothFail();
});

test('Сбой записи или замены после подготовки сохраняет прошлый набор целиком', t => {
  const { path, output, write, generate, simulate } = project(t);
  write('spacing', { space100: 9 });
  success(generate());
  const original = contents(output);
  write('spacing', { space100: 6.5 });
  write('shape', { small: 2, medium: 4, large: 8 });
  for (const operation of ['writeFileSync', 'renameSync']) {
    const result = simulate(`
      const original = fs.${operation};
      let calls = 0;
      fs.${operation} = (...args) => {
        if (++calls === 2) throw new Error('Сбой ${operation}');
        return original(...args);
      };
    `);
    failure(result, new RegExp('Сбой ' + operation));
    assert.deepEqual(contents(output), original);
    assert.deepEqual(readdirSync(path('tokens')), ['generated']);
  }
});

test('Проверка и генерация одинаково разрешают «..» после ссылки и отклоняют саму ссылку на папку основ', {
  skip: process.platform === 'win32',
}, t => {
  const { path, input, write, check, run } = project(t);
  write('spacing', { space100: 6 });
  mkdirSync(path('other/sub'), { recursive: true });
  mkdirSync(path('other/foundations'));
  writeFileSync(path('other/foundations/spacing.json'), '{"space100":-1}');
  symlinkSync('other/sub', path('via'));
  for (const file of ['via/../foundations', 'via/../foundations/', 'via/../foundations/.', 'via/../foundations/spacing.json']) {
    failure(check(file), /space100/);
  }
  failure(run('core/scripts/generate.js', 'via/..'), /space100/);
  symlinkSync(input, path('link'));
  for (const folder of ['link', 'link/', 'link///', 'link/.', 'link/./', './link/.///./']) {
    failure(check(folder), /ссылк/);
  }
  writeFileSync(path('spacing.json'), '{"space100":2}');
  success(check('.'));
  cpSync(input, path('data.'), { recursive: true });
  success(check('data././.'));
});

test('Перед заменой и очисткой сохраняется даже посторонний файл, появившийся во время расчёта', t => {
  const { output, write, generate, simulate } = project(t);
  write('spacing', { space100: 5 });
  success(generate());
  const before = contents(output);
  write('spacing', { space100: 9 });
  for (const args of [[], ['--clean']]) {
    const result = simulate(`
      const rename = fs.renameSync;
      fs.renameSync = (from, to) => {
        if (basename(from) === 'generated') fs.writeFileSync(join(from, 'own.json'), 'Мои данные');
        return rename(from, to);
      };
    `, ...args);
    const message = failure(result, /посторонний/);
    const file = join(output, 'own.json');
    assert.ok(message.includes(file), message);
    assert.deepEqual(contents(output), { ...before, 'own.json': Buffer.from('Мои данные') });
    rmSync(file);
  }
});

test('Ошибка удаления временной папки сохраняет статус операции и указывает остаток вне tokens/', t => {
  const { path, output, write, read, generate, simulate } = project(t);
  write('spacing', { space100: 5 });
  success(generate());
  const before = contents(output);
  write('spacing', { space100: 9 });
  const cleanup = "fs.rmSync = () => { throw new Error('Сбой уборки'); };";
  const failed = simulate(cleanup + `
    const rename = fs.renameSync;
    let fail = true;
    fs.renameSync = (from, to) => {
      if (basename(to) === 'generated' && fail) {
        fail = false;
        throw new Error('Сбой замены');
      }
      return rename(from, to);
    };
  `);
  failure(failed, /Сбой замены/);
  assert.deepEqual(contents(output), before);
  for (const args of [[], ['--clean']]) {
    const result = simulate(cleanup, ...args);
    success(result);
    const leftovers = readdirSync(path('.')).filter(name => name.startsWith('.generated-'));
    assert.ok(leftovers.some(name => result.stderr.includes(name)), result.stderr);
    assert.deepEqual(readdirSync(path('tokens')), args.length ? [] : ['generated']);
    if (!args.length) assert.equal(read('spacing').sys.measurement.space100, 9);
  }
});

test('При невозможности возврата прошлый набор остаётся по указанному в ошибке пути', t => {
  const { path, output, write, generate, simulate } = project(t);
  write('spacing', { space100: 5 });
  success(generate());
  const original = contents(output);
  write('spacing', { space100: 9 });
  const result = simulate(`
    const rename = fs.renameSync;
    fs.renameSync = (from, to) => {
      if (basename(to) === 'generated') throw new Error('Сбой замены');
      return rename(from, to);
    };
  `);
  const message = failure(result, /Сбой замены/);
  const temp = readdirSync(path('.')).find(name => name.startsWith('.generated-'));
  const backup = readdirSync(path(temp)).map(name => join(path(temp), name)).find(path => message.includes(path));
  assert.ok(backup, message);
  assert.deepEqual(contents(backup), original);
});

test('Смена шага и масштаба тени обновляет только связанные группы', t => {
  const { output, write, generate, read } = project(t);
  const data = parameters();
  for (const [name, values] of Object.entries(data)) write(name, values);
  success(generate());
  const before = contents(output);
  write('spacing', { space100: 7.25 });
  write('elevation', { ...data.elevation, shadowScale: 0.625 });
  success(generate());
  const after = contents(output);
  assert.equal(read('spacing').sys.measurement.space150, 10.875);
  assert.equal(read('elevation').sys.shadow.level2.$value[1].blur, 3.75);
  for (const name of Object.keys(before)) {
    if (!['spacing.json', 'elevation.json'].includes(name)) assert.deepEqual(before[name], after[name]);
  }
});

test('Дубликаты в палитре и стилях сохраняют исходные файлы и результаты генерации', t => {
  const { input, output, write, generate, check } = project(t);
  const { colors, typography } = parameters();
  write('colors', colors);
  write('typography', typography);
  success(generate());
  const before = contents(output);
  for (const [name, data, key] of [
    ['colors', colors, 'primary'], ['typography', typography, 'body-medium'], ['typography', typography, 'weight'],
  ]) {
    write(name, JSON.stringify(data).replace(`"${key}":`, `"${key}":0,"${key}":`));
    const source = contents(input);
    for (const result of [check('foundations/'), generate()]) {
      failure(result, new RegExp(key + ' повторяется'));
      assert.deepEqual(contents(input), source);
      assert.deepEqual(contents(output), before);
    }
    write(name, data);
  }
});

test('Проверка и сборка сообщают об ошибках в каждой теме и сохраняют палитру и токены', t => {
  const { path, write, generate, output, check } = project(t);
  const data = parameters();
  const { palette } = data.colors;
  const { light, dark } = palette.themes;
  const file = 'foundations/colors.json';
  for (const themes of [{ light }, { dark }, { light, dark }]) {
    palette.themes = structuredClone(themes);
    write('colors', { palette });
    const valid = check(file);
    assert.equal(valid.status, 0, valid.stderr);
    success(generate());
    const previous = contents(output);
    const errors = [];
    for (const [theme, colors] of Object.entries(palette.themes)) {
      colors['surface-bright'] = '#F0F0F0';
      colors.caption = '#767676';
      colors.focus = '#949494';
      errors.push(`${theme} · caption на surface-bright — 3,99:1, минимум 4,5:1`,
        `${theme} · focus на surface-bright — 2,66:1, минимум 3:1`);
    }
    write('colors', { palette });
    const source = readFileSync(path(file));
    for (const command of [() => check(file), generate]) {
      const { status, stderr } = command();
      assert.equal(status, 1, stderr);
      for (const error of errors) assert.ok(stderr.includes(error), stderr);
      assert.deepEqual(readFileSync(path(file)), source);
      assert.deepEqual(contents(output), previous);
    }
  }
});
