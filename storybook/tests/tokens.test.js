import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  cpSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, readlinkSync, renameSync,
  rmSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { contents, project, withBadge } from '../../tests/product.js';

function temporaryDirectory(t) {
  const dir = mkdtempSync(join(tmpdir(), 'tokens-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

const json = 'example-design/tokens.json';
const styles = 'web/tokens.css';

function repository(t) {
  const cwd = temporaryDirectory(t);
  const path = file => join(cwd, file);
  for (const dir of ['package.json', 'build-tokens.js', 'core', 'example-design', 'web']) {
    cpSync(dir, path(dir), { recursive: true, filter: file => !file.endsWith(join('tokens', 'generated')) });
  }
  assert.ok(!existsSync(path('example-design/tokens/generated')));
  const run = (...args) => spawnSync(process.execPath, args, { cwd, encoding: 'utf8' });
  const build = () => run('--run', 'build-tokens');
  const read = file => readFileSync(path(file), 'utf8');
  return { path, read, run, build };
}

test('Сборка с нуля, повторная сборка и запись на новый путь воспроизводят JSON и CSS побайтно', t => {
  const { path, build, run } = repository(t);
  const read = file => readFileSync(path(file));
  const reference = [json, styles].map(read);
  function compare() {
    for (const [i, file] of [json, styles].entries()) {
      assert.ok(read(file).equals(reference[i]), `${file} устарел. Выполните npm run build-tokens и включите результат в Git.`);
    }
  }
  for (let n = 0; n < 2; n++) {
    const { status, stderr } = build();
    assert.equal(status, 0, stderr);
    compare();
  }
  for (const args of [
    ['core/scripts/generate.js', 'example-design'],
    ['core/scripts/assemble.js', 'example-design', '--output', '../repeat.json'],
    ['web/build.js', 'repeat.json', 'repeat.css'],
  ]) {
    const { status, stderr } = run(...args);
    assert.equal(status, 0, stderr);
  }
  assert.deepEqual(['repeat.json', 'repeat.css'].map(read), reference);
  compare();

  for (const file of [json, styles]) rmSync(path(file));
  rmSync(path('example-design/tokens/generated'), { recursive: true });
  const result = build();
  assert.equal(result.status, 0, result.stderr);
  compare();
});

test('Сборка CSS не зависит от форматирования JSON и заменяет ручные правки', t => {
  const { path, read, run } = repository(t);
  function generate() {
    const result = run('web/build.js', json, styles);
    assert.equal(result.status, 0, result.stderr);
    return read(styles);
  }
  const initial = read(styles);
  const tokens = JSON.parse(read(json));
  writeFileSync(path(json), JSON.stringify(tokens));
  assert.equal(generate(), initial, 'Изменилось только форматирование JSON');
  writeFileSync(path(styles), initial + '/* правка */');
  assert.equal(generate(), initial);
  tokens.ds.sys.measurement.space150 = 9.75;
  writeFileSync(path(json), JSON.stringify(tokens));
  assert.match(generate(), /--ds-sys-measurement-space150: 9.75px;/);
});

test('Каждый шаг общей сборки сохраняет авторские данные и предыдущую пару при ошибке', t => {
  const { path, read, build } = repository(t);
  const saved = [json, styles].map(read);
  const space = 'example-design/foundations/spacing.json';
  const file = 'example-design/tokens/check.json';
  const own = () => ['foundations', 'docs', 'resources', 'tokens'].map(folder =>
    Object.entries(contents(path('example-design/' + folder))).filter(([name]) => !/^generated[/\\]/.test(name)));
  const write = (target, value) => writeFileSync(path(target), JSON.stringify(value));
  function reject(reason) {
    const before = own();
    const { status, stderr } = build();
    assert.equal(status, 1, stderr);
    assert.match(stderr, reason);
    assert.deepEqual([json, styles].map(read), saved);
    assert.deepEqual(own(), before);
    assert.ok(!readdirSync(path('.')).some(name => name.startsWith('.tokens-')));
  }
  write(space, { space100: 0 });
  reject(/spacing.json.*space100/);
  write(space, { space100: 6.5 });
  for (const [data, reason] of [
    [{ sys: { measurement: { space100: 6 } } }, /space100.*повторно/],
    [{ signal: { gap: '{signal.missing}' } }, /signal.missing/],
    [{ signal: { a: '{signal.b}', b: '{signal.a}' } }, /цикл/],
    [{ signal: { $type: 'bad', gap: 12 } }, /неизвестный тип "bad"/],
    [{ signal: { $type: 'number', gap: { x: 1 }, 'gap-x': 2 } }, /Совпали имена CSS/],
    [{ signal: { $type: 'keyword', fade: 'INHERIT' } }, /слово CSS.*INHERIT/],
  ]) {
    write(file, data);
    reject(reason);
  }
  write(file, { signal: { $type: 'keyword', fade: 'ease-out' } });
  const result = build();
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(read(json)).ds.sys.measurement.space150, 9.75);
  assert.match(read(styles), /--ds-sys-measurement-space150: 9.75px;/);
});

test('Сбой очистки после записи CSS не меняет результат замены и не скрывает её ошибку', t => {
  const { path, read, run } = repository(t);
  writeFileSync(path('fail.mjs'), `
    import fs from 'node:fs';
    import { syncBuiltinESMExports } from 'node:module';
    const rename = fs.renameSync;
    fs.renameSync = (from, to) => {
      if (to === '${styles}') throw new Error('EIO при замене CSS');
      rename(from, to);
    };
    fs.rmSync = () => { throw new Error('EACCES при очистке'); };
    syncBuiltinESMExports();
  `);
  const attempt = (...args) => run('--import', './fail.mjs', ...args);
  const warning = /временную папку .*\.tokens-.*EACCES/;
  const success = attempt('web/build.js', json, 'new.css');
  assert.equal(success.status, 0, success.stderr);
  assert.match(success.stderr, warning);
  assert.equal(read('new.css'), read(styles));

  writeFileSync(path(styles), '/* прежние стили */');
  writeFileSync(path('example-design/foundations/spacing.json'), '{"space100":6.5}');
  const previous = [json, styles].map(read);
  for (const args of [['web/build.js', json, styles], ['build-tokens.js']]) {
    const { status, stderr } = attempt(...args);
    assert.equal(status, 1, stderr);
    assert.match(stderr, /EIO при замене CSS/);
    assert.match(stderr, warning);
    assert.deepEqual([json, styles].map(read), previous);
  }
});

test('Для сборки CSS достаточно web/build.js и готовых токенов продукта', t => {
  const dir = temporaryDirectory(t);
  copyFileSync('web/build.js', join(dir, 'build.js'));
  const input = join(dir, 'product.json');
  const output = join(dir, 'styles.css');
  for (const themes of [['dark'], ['light'], ['dark', 'light']]) {
    const tokens = JSON.parse(readFileSync(json));
    const sys = tokens.ds.sys;
    const { $type, ...colors } = sys.color;
    for (const [role, { $value: values }] of Object.entries(colors)) {
      const fallback = values.light ?? values.dark;
      sys.color[role].$value = Object.fromEntries(themes.map(name => [name, values[name] ?? fallback]));
    }
    if (themes.length === 2) {
      sys.color.primary.$value = { light: '#ABCDEF', dark: '#abcdef' };
      sys.color.shadow.$value = { light: '#121212', dark: '#102030' };
    }
    sys.measurement.space150 = 9.75;
    sys.shape.corner.medium = 5.5;
    sys.shadow.level2.$value = [
      { offsetX: 0, offsetY: 1.125, blur: 2.25, spread: 0, opacity: 19.5, color: '{ds.sys.color.shadow}' },
      { offsetX: 0, offsetY: 2.25, blur: 6.75, spread: 2.25, opacity: 12, color: '{ds.sys.color.primary}' },
    ];
    sys.opacity.scrim = 28;
    writeFileSync(input, JSON.stringify(tokens));
    execFileSync(process.execPath, ['build.js', input, output], { cwd: dir });
    const css = readFileSync(output, 'utf8');
    const root = css.split(':root {')[1].split('}')[0];
    const supported = themes.length === 2 ? 'light dark' : themes[0];
    assert.ok(root.includes(`color-scheme: ${supported};`));
    const variables = [...css.matchAll(/^  (--ds-sys-[\w-]+):/gm)].map(match => match[1]);
    assert.equal(new Set(variables).size, variables.length, 'Каждый токен объявлен один раз');
    if (themes.length === 2) {
      assert.ok(root.includes('--ds-sys-color-primary: #ABCDEF;'));
      assert.ok(root.includes('--ds-sys-color-shadow: light-dark(#121212, #102030);'));
    } else {
      assert.doesNotMatch(css, /light-dark\(|data-scheme=/);
    }
    for (const [role, { $value: { light, dark } }] of Object.entries(colors)) {
      const expected = light && dark && light.toUpperCase() !== dark.toUpperCase()
        ? `light-dark(${light}, ${dark})` : light ?? dark;
      assert.ok(root.includes(`--ds-sys-color-${role}: ${expected};`), role);
    }
    assert.ok(css.includes('--ds-sys-measurement-space150: 9.75px;'));
    assert.ok(css.includes('--ds-sys-shape-corner-medium: 5.5px;'));
    assert.ok(css.includes('--ds-sys-shape-corner-full: calc(infinity * 1px);'));
    assert.ok(css.includes('--ds-sys-elevation-level2: 3px;'));
    assert.ok(css.includes('--ds-sys-shadow-level0: none;'));
    assert.ok(css.includes('--ds-sys-shadow-level2: 0px 1.125px 2.25px 0px color-mix(in srgb, var(--ds-sys-color-shadow) 19.5%, transparent),\n' +
      '    0px 2.25px 6.75px 2.25px color-mix(in srgb, var(--ds-sys-color-primary) 12%, transparent);'));
    assert.ok(css.includes('--ds-sys-opacity-scrim: 28%;'));
    assert.doesNotMatch(css, /null|undefined|NaN/);

  }
});

test('Обе команды отклоняют папку и ссылку на папку вместо файла CSS, сохраняя данные и ссылку', t => {
  const { path, run, build } = repository(t);
  function reject(output, command) {
    const saved = contents(path('.'));
    const { status, stderr } = command();
    assert.equal(status, 1, stderr);
    assert.ok(stderr.includes(output), stderr);
    assert.match(stderr, /укажите имя файла CSS вместо папки/i);
    assert.doesNotMatch(stderr, /ENOTDIR/);
    assert.deepEqual(contents(path('.')), saved);
  }

  symlinkSync(path('web'), path('web-alias'), 'junction');
  const alias = readlinkSync(path('web-alias'));
  for (const output of ['web/', 'web', 'web-alias', 'web-alias/']) {
    reject(output, () => run('web/build.js', json, output));
    assert.equal(readlinkSync(path('web-alias')), alias);
  }

  writeFileSync(path('example-design/foundations/spacing.json'), '{"space100":6.5}');
  rmSync(path(styles));
  mkdirSync(path(styles));
  writeFileSync(path(styles + '/tokens.css'), '/* прежние стили */');
  reject(styles, build);

  renameSync(path(styles), path('example-destination'));
  symlinkSync(path('example-destination'), path(styles), 'junction');
  const destination = readlinkSync(path(styles));
  reject(styles, build);
  assert.equal(readlinkSync(path(styles)), destination);
});

test('Ошибка сборки CSS сохраняет исходные токены и предыдущие стили', t => {
  const dir = temporaryDirectory(t);
  const input = join(dir, 'tokens.json');
  const output = join(dir, 'tokens.css');
  writeFileSync(output, '/* прежние стили */');
  function reject(source, error, target = output) {
    writeFileSync(input, source);
    const result = spawnSync(process.execPath, ['web/build.js', input, target], { encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.match(result.stderr, error);
    assert.equal(readFileSync(input, 'utf8'), source);
    assert.equal(readFileSync(output, 'utf8'), '/* прежние стили */');
  }
  reject('{}', /префикс/);
  reject('{"alpha":{}}', /alpha.*нет токенов/);
  reject(readFileSync(json, 'utf8'), /путь, отличный от исходного/, input);
  const tokens = JSON.parse(readFileSync(json));
  reject(JSON.stringify({ ...tokens, alpha: tokens.ds }), /префикс/);
  for (const bad of ['', 'Alpha', '1a', 'a.b', 'a--b', 'a-', 'a b', 'а']) {
    reject(JSON.stringify({ [bad]: tokens.ds }), /префикс/);
  }
  for (const [ref, reason] of [
    ['{ds.sys.color.missing}', /missing/],
    ['{ds.sys.color.primary.light}', /поле стиля/],
    ['{ds.comp.button.outlined.icon.color}', /цикл/],
    ['{ds.comp.button.outlined}', /ссылку/],
    ['{other.sys.color.primary}', /ссылку/],
  ]) {
    const broken = structuredClone(tokens);
    broken.ds.comp.button.outlined['label-text'].color = ref;
    reject(JSON.stringify(broken), reason);
  }
  tokens.ds.sys.shadow.level2.$value[0].blur = null;
  reject(JSON.stringify(tokens), /shadow\.level2\[0\]\.blur/);
  tokens.ds.sys.color.primary.$value = { light: 'не цвет' };
  reject(JSON.stringify(tokens), /color\.primary/);
  const style = { size: 14, 'line-height': 20, weight: 500, tracking: 0.1 };
  const invalid = (signal, reason) => reject(JSON.stringify({ alpha: { signal } }), reason);
  for (const size of [0, -1, '12', null]) {
    invalid({ $type: 'typography', body: { $value: { ...style, size } } }, /alpha.signal.body.size/);
  }
  for (const word of ['Initial', 'INHERIT', 'Unset', 'revert', 'REVERT-LAYER', 'revert-rule', 'red; color:blue']) {
    invalid({ $type: 'keyword', value: word }, /alpha.signal.value.*слово CSS/);
  }
  for (const [type, value] of [['duration', -1], ['opacity', 101], ['radius', -1], ['number', '0'], ['color', 'red']]) {
    invalid({ $type: type, ink: value }, /alpha.signal.ink/);
  }
  invalid({ gap: { $type: 'dimention', $value: 1 } }, /alpha.signal.gap.*dimention/);
  invalid({ $type: 'number', icon: { size: 1 }, 'icon-size': 2 }, /alpha.signal.icon\.size.*alpha.signal.icon-size/);
  for (const field of ['size', 'line-height-length', 'weight']) {
    invalid({ body: { $type: 'typography', $value: style }, ['body-' + field]: { $type: 'number', $value: 12 } },
      new RegExp('alpha.signal.body и alpha.signal.body-' + field));
  }
  reject(readFileSync(json, 'utf8'), /путь|ENOENT/i, join(dir, 'missing/result.css'));
});

test('Кнопка сохраняет связи с основами и с подписью для всех оформлений', () => {
  const { ds: { sys, comp } } = JSON.parse(readFileSync(json));
  const source = JSON.parse(readFileSync('example-design/tokens/comp/button.json'));
  assert.deepEqual(source, JSON.parse(readFileSync('core/components/button.json')));
  assert.deepEqual(comp, JSON.parse(JSON.stringify(source.comp).replaceAll('"{', '"{ds.')));
  assert.deepEqual(comp.button.motion.shape, {
    duration: { $type: 'duration', $value: 100 }, easing: { $type: 'keyword', $value: 'ease-out' },
  });
  for (const [size, height] of [['xsmall', 32], ['small', 40], ['medium', 56]]) {
    const group = comp.button[size];
    const label = size === 'medium' ? 'title-medium' : 'label-large';
    assert.equal(group.container['min-height'].$value, height);
    assert.equal(group['label-text'], `{ds.sys.typescale.${label}}`);
    assert.equal(group.icon.size, `{ds.comp.button.${size}.label-text.line-height}`);
  }
  const { state } = JSON.parse(readFileSync('example-design/foundations/state.json'));
  assert.deepEqual(state, JSON.parse(readFileSync('core/foundations/state/state.json')).state);
  assert.partialDeepStrictEqual(sys.state, state);
  for (const variant of ['filled', 'tonal', 'elevated', 'outlined', 'text']) {
    const style = comp.button[variant];
    assert.equal(style.icon.color, `{ds.comp.button.${variant}.label-text.color}`);
    assert.equal(style.disabled.icon.opacity, `{ds.comp.button.${variant}.disabled.label-text.opacity}`);
    assert.equal(style.hovered['state-layer'].opacity, '{ds.sys.state.hover.state-layer-opacity}');
    assert.equal(style.pressed['state-layer'].opacity, '{ds.sys.state.pressed.state-layer-opacity}');
    for (const [role, override] of Object.entries(style.role)) {
      const container = variant === 'filled' ? '' : '-container';
      assert.equal(override['label-text'].color, `{ds.sys.color.on-${role}${container}}`);
      if (['filled', 'tonal'].includes(variant)) assert.equal(override.container.color, `{ds.sys.color.${role}${container}}`);
      else assert.deepEqual(Object.keys(override), ['label-text']);
    }
  }
  const css = readFileSync('web/tokens.css', 'utf8');
  assert.ok(css.includes('--ds-comp-button-outlined-icon-color: var(--ds-comp-button-outlined-label-text-color);'));
  assert.ok(css.includes('--ds-comp-button-small-icon-size: var(--ds-comp-button-small-label-text-line-height-length);'));
});

test('Кнопка только S и своя метка с промежуточными ссылками. Меняем только настройку префикса', t => {
  const { path, run, read, write } = withBadge(t);
  let initial;
  for (const prefix of ['ds', 'alpha', 'a-2']) {
    if (prefix !== 'ds') write('.designconfig.json', { prefix });
    run('assemble', '.');
    execFileSync(process.execPath, ['web/build.js', path('tokens.json'), path('tokens.css')]);
    const css = read('tokens.css');
    initial ??= css;
    assert.equal(css, initial.replaceAll('--ds-', '--' + prefix + '-'));
    assert.doesNotMatch(css, /-button-(?:tonal|text|elevated|xsmall|medium)-/);
    const id = '--' + prefix + '-';
    for (const name of ['filled', 'outlined']) assert.ok(css.includes(id + 'comp-button-' + name + '-icon-color:'));
    for (const [from, to] of [
      ['comp-badge-fade', 'signal-short'], ['comp-badge-color', 'signal-caption'],
      ['signal-caption', 'comp-button-outlined-icon-color'], ['comp-badge-icon', 'comp-badge-style-line-height-length'],
      ['comp-badge-warning', 'comp-button-outlined-role-warning-label-text-color'],
    ]) assert.ok(css.includes(`${id}${from}: var(${id}${to});`), from);
    for (const field of ['size', 'line-height', 'line-height-length', 'weight', 'tracking']) {
      const expected = ['comp-badge-style', 'signal-label', 'comp-button-small-label-text', 'sys-typescale-label-large'];
      for (let i = 1; i < expected.length; i++) {
        assert.ok(css.includes(`${id}${expected[i - 1]}-${field}: var(${id}${expected[i]}-${field});`), field);
      }
    }
    for (const [, ref] of css.matchAll(/var\((--[\w-]+)\)/g)) assert.ok(css.includes(ref + ':'), ref);
  }
});

test('Один :root содержит только публичные переменные, включая варианты и роли tone и scheme', t => {
  const { path, run, write, read } = project(t);
  const quiet = { $type: 'color', ink: '#0000FF', role: { risk: { ink: '#FF0000' } } };
  write('tokens/own.json', { comp: { tone: { quiet }, scheme: { quiet } } });
  run('assemble', '.');
  execFileSync(process.execPath, ['web/build.js', path('tokens.json'), path('tokens.css')]);
  const css = read('tokens.css');
  const names = ['tone', 'scheme'].flatMap(name => [
    `  --ds-comp-${name}-quiet-ink: #0000FF;`,
    `  --ds-comp-${name}-quiet-role-risk-ink: #FF0000;`,
  ]);
  const header = '/* Файл создан из tokens.json. Для обновления запустите web/build.js. */\n';
  assert.equal(css, `${header}:root {\n${names.sort().join('\n')}\n}\n`);
  for (const source of [css, readFileSync(styles, 'utf8')]) {
    assert.ok(source.startsWith(header), 'Проверьте заголовок CSS');
    assert.match(source.slice(header.length), /^:root \{[^{}]+\}\n$/);
    const ids = [...source.matchAll(/^  (--[\w-]+):/gm)].map(([, id]) => id);
    assert.equal(new Set(ids).size, ids.length);
    assert.ok(ids.every(id => id.startsWith('--ds-')));
  }
});

test('Без основ и палитры единицы определяет тип. Вложенные группы и поля стиля сохраняют ближайшие ссылки', t => {
  const { path, run, write, read } = project(t);
  function convert(data) {
    write('tokens/any/depth/independent.json', data);
    run('assemble', '.');
    execFileSync(process.execPath, ['web/build.js', path('tokens.json'), path('tokens.css')]);
    const css = read('tokens.css');
    assert.doesNotMatch(css, /color-scheme|data-scheme|light-dark/);
    return css;
  }
  const motion = convert({ sys: { motion: { $type: 'duration', short: 100, nested: { tiny: 0.5 } } } });
  assert.match(motion, /--ds-sys-motion-short: 100ms;/);
  assert.match(motion, /--ds-sys-motion-nested-tiny: 0.5ms;/);
  const typed = ($type, $value) => ({ $type, $value });
  const css = convert({ signal: {
    $type: 'number', gap: 500, opacity: typed('duration', 12.5), duration: typed('dimension', -2),
    width: typed('opacity', 19), round: typed('radius', 'full'), stroke: typed('radius', 3.25),
    ease: typed('keyword', 'ease-out'), ink: typed('color', 'transparent'), shadow: typed('shadow', []),
    text: { $type: 'typography', body: { $value: { size: 14, 'line-height': 20, tracking: 0.1, weight: 500 } },
      title: '{signal.text.body}' },
    tall: typed('dimension', '{signal.text.title.line-height}'), same: typed('dimension', '{signal.tall}'),
    bold: '{signal.text.title.weight}', small: typed('dimension', '{signal.text.title.size}'),
    tracking: typed('dimension', '{signal.text.title.tracking}'),
  } });
  const expected = {
    gap: '500', opacity: '12.5ms', duration: '-2px', width: '19%', round: 'calc(infinity * 1px)',
    stroke: '3.25px', ease: 'ease-out', ink: 'transparent', shadow: 'none',
    'text-body-size': '0.875rem', 'text-body-line-height': 'calc(20 / 14)', 'text-body-line-height-length': '1.25rem',
    'text-body-weight': '500', 'text-body-tracking': 'calc(0.1em / 14)',
    tall: 'var(--ds-signal-text-title-line-height-length)', same: 'var(--ds-signal-tall)',
    bold: 'var(--ds-signal-text-title-weight)', small: 'var(--ds-signal-text-title-size)',
    tracking: 'var(--ds-signal-text-title-tracking)',
  };
  for (const [name, value] of Object.entries(expected)) assert.ok(css.includes(`--ds-signal-${name}: ${value};`), name);
});
