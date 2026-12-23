import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';

function project(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'assemble-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const path = name => join(cwd, name);
  cpSync('core/scripts', path('core/scripts'), { recursive: true });
  cpSync('core/package.json', path('core/package.json'));
  function write(name, value) {
    mkdirSync(dirname(path(name)), { recursive: true });
    writeFileSync(path(name), typeof value === 'string' ? value : JSON.stringify(value));
  }
  const input = (data, name = 'all.json') => write('tokens/' + name, data);
  const read = (file = 'tokens.json') => readFileSync(path(file), 'utf8');
  const run = (...args) => spawnSync(process.execPath, args, { cwd, encoding: 'utf8' });
  const assemble = (...args) => run('core/scripts/assemble.js', '.', ...args);
  function build() {
    success(assemble());
    return JSON.parse(read());
  }
  return { path, read, write, input, run, assemble, build };
}

function success({ status, stderr }) {
  assert.equal(status, 0, stderr);
  assert.equal(stderr, '');
}

function failure({ status, stderr, stdout }, ...patterns) {
  assert.equal(status, 1, stderr);
  assert.equal(stdout, '');
  for (const pattern of patterns) assert.match(stderr, pattern);
  return stderr;
}

const typed = ($type, $value) => ({ $type, $value });
const style = { size: 64, 'line-height': 60, weight: 420.5, tracking: -0.5 };
const layer = { offsetX: -1, offsetY: 0.5, blur: 0, spread: -2, opacity: 15, color: '{brand.tint}' };

test('Набор из одной группы без основ. Проверка не пишет файлов, повторная сборка сохраняет эталон', t => {
  const { path, input, assemble, build, read } = project(t);
  const brand = { $type: 'duration', fade: 100, instant: 0 };
  input({ brand }, 'my product/2026/durations.JSON');
  success(assemble('--check'));
  assert.ok(!existsSync(path('tokens.json')));
  assert.deepEqual(build(), { ds: { brand } });
  const before = read();
  const guide = readFileSync('core/tokens/README.md', 'utf8').split('## Как сверить токены с эталоном')[1];
  const [, options] = guide.match(/^node[ \t]+core\/scripts\/assemble\.js[ \t]+\.[ \t]+(.+)$/m);
  success(assemble(...options.trim().split(/\s+/)));
  assert.equal(read('repeat.json'), before);
  input({ brand: { slow: 450 } });
  success(assemble('--check'));
  success(assemble('--output', 'repeat.json'));
  assert.equal(JSON.parse(read('repeat.json')).ds.brand.slow, 450);
  assert.equal(read(), before);
});

test('Пример метки из руководства воспроизводится без дополнительных данных', t => {
  const { input, write, build } = project(t);
  const example = readFileSync('core/tokens/README.md', 'utf8').split('### Пример метки')[1];
  const [motion, badge, expected] = [...example.matchAll(/```json\s+([^]*?)```/g)].map(match => JSON.parse(match[1]));
  write('.designconfig.json', { prefix: 'alpha' });
  input(motion, 'sys/motion.json');
  input(badge, 'comp/badge.json');
  assert.deepEqual(build(), expected);
});

test('Разделение и перенос меняют только файлы. Типы наследуются после объединения, пустые группы исчезают', t => {
  const { path, input, read, build } = project(t);
  const duration = { $type: 'duration', short: 100, long: 400 };
  const motion = {
    $type: 'number', duration, delay: typed('duration', 12.5), factor: -1.5,
    neighbor: { frequency: 2 }, label: typed('keyword', 'ease-out'),
  };
  input({ sys: { motion } });
  assert.deepEqual(build(), { ds: { sys: { motion } } });
  const before = read();
  rmSync(path('tokens/all.json'));
  input({ sys: { motion: { duration: { long: 400 }, neighbor: motion.neighbor } } }, 'a/one.json');
  input({ sys: { motion: { $type: 'number', duration: { $type: 'duration', short: 100 } } } }, 'types.json');
  input({ sys: { motion: {
    label: motion.label, factor: -1.5, delay: motion.delay, duration: { $type: 'duration' },
  } }, draft: { foo: {}, empty: { $type: 'number' } } }, 'z/other.json');
  build();
  assert.equal(read(), before);
});

test('Общие правила для всех групп, префикс совпадает с группой. Каждая ссылка сохраняет ближайшую цель', t => {
  const { write, input, read, build } = project(t);
  const shadow = typed('shadow', [layer, { ...layer, color: '#334455', opacity: 30 }]);
  const theme = { light: '{brand.blue.light}', dark: '{brand.blue.dark}' };
  const data = {
    brand: { blue: { $type: 'color', light: '#112233', dark: 'transparent' }, tint: typed('color', theme) },
    theme: { edge: typed('radius', 'full'), small: typed('radius', 0), shadow, flat: typed('shadow', []) },
    comp: { tag: { overlay: '{theme.shadow}' }, card: { shade: '{comp.tag.overlay}' } },
  };
  input(data);
  write('docs/README.md', 'comp.card.shade');
  for (const prefix of ['ds', 'alpha', 'brand']) {
    if (prefix !== 'ds') write('.designconfig.json', { prefix });
    const expected = JSON.parse(JSON.stringify(data).replaceAll('"{', '"{' + prefix + '.'));
    assert.deepEqual(build(), { [prefix]: expected });
    assert.equal(read('tokens/all.json'), JSON.stringify(data));
    assert.equal(read('docs/README.md'), 'comp.card.shade');
  }
});

test('Ручной стиль допускает плотную строку. Через промежуточный стиль доступны четыре типизированных поля', t => {
  const { input, build, assemble, read } = project(t);
  const text = {
    font: typed('typography', style), alias: '{text.font}',
    lengths: { $type: 'dimension', a: '{text.alias.size}', b: '{text.alias.line-height}', c: '{text.alias.tracking}' },
    weight: typed('number', '{text.alias.weight}'),
  };
  input({ text });
  const { ds } = build();
  assert.deepEqual(ds.text.font.$value, style);
  assert.equal(ds.text.alias, '{ds.text.font}');
  assert.equal(ds.text.lengths.b, '{ds.text.alias.line-height}');
  const before = read();
  for (const size of [0, -1]) {
    input({ text: { font: typed('typography', { ...style, size }) } });
    failure(assemble(), /all.json.*text.font.size.*больше нуля/);
    assert.equal(read(), before);
  }
  input({ text: { $type: 'typography',
    min: { $value: { ...style, weight: 1 } }, max: { $value: { ...style, weight: 1000 } },
  } });
  success(assemble('--check'));
});

test('Границы чисел, формы значений и вложенные ошибки проверяются за один запуск', t => {
  const { input, assemble } = project(t);
  input({ data: {
    time: typed('duration', -0.1), dim: typed('dimension', '1'), alpha: typed('opacity', 100.1),
    low: typed('opacity', -2), corner: typed('radius', -1), invalid: typed('radius', null),
    word: typed('keyword', '1!'), hue: typed('color', '#fff'), name: typed('number', false),
    text: typed('typography', { size: '{data.dim}', weight: 0, 'line-height': 0, extra: 1 }),
    bold: typed('typography', { ...style, weight: 1001 }),
    layers: typed('shadow', [{ ...layer, color: 'red', blur: -1, opacity: 101, offsetX: '{data.dim}', spread: null }]),
    plain: { $type: 'shadow', wrong: [] }, unit: 5, mode: 'ease', typo: { $type: 'dimention' },
  } });
  const messages = failure(assemble('--check'));
  for (const name of [
    'time', 'dim', 'alpha', 'low', 'corner', 'invalid', 'word', 'hue', 'name',
    'text.size', 'text.weight', 'text.tracking', 'text.line-height', 'text.extra', 'bold.weight',
    'layers[0].color', 'layers[0].blur', 'layers[0].opacity', 'layers[0].offsetX', 'layers[0].spread',
    'plain.wrong', 'unit', 'mode', 'typo',
  ]) assert.ok(messages.includes('data.' + name + ':'), name + '\n' + messages);
  assert.equal(failure(assemble()), messages);
  input('{"data":{"$type":"number","huge":1e9999}}');
  failure(assemble(), /data.huge/);
});

test('Не принимаются дубликаты внутри объектов, даже с экранированием, повторы между файлами и разделённые токены', t => {
  const { write, input, assemble, read } = project(t);
  write('tokens.json', 'эталон');
  input(String.raw`{"brand":{"$type":"duration","a":10,"\u0061":10,"b":1,"b":2,"c":0,"gap":{"$type":"dimension"}}}`, 'a.json');
  input({ brand: { $type: 'number', c: 0, gap: { $value: 8 } } }, 'b.json');
  input({ $type: 'color', bad: 2, 'left--right': {}, good: { bad: { $value: 4, extra: 0 } } }, 'c.json');
  input('{"sys":{"sh":{"$type":"shadow","$value":[{"blur":1,"blur":2}]}}}', 'd.json');
  const stderr = failure(assemble(),
    /a.json.*brand.a повторяется/, /a.json.*brand.b повторяется/, /a.json.*b.json.*brand.c/,
    /a.json.*b.json.*brand.gap.*конфликт/, /a.json.*b.json.*разные типы/, /c.json.*\$type/,
    /c.json.*bad.*корне/, /c.json.*left--right/, /c.json.*good.bad.extra/, /d.json.*sys.sh.\$value.0.blur повторяется/);
  assert.equal(failure(assemble('--check')), stderr);
  assert.equal(read(), 'эталон');
});

test('Повтор ключа с точкой не скрывает ошибку в одноимённых вложенных ключах', t => {
  const { input, assemble } = project(t);
  input('{"g":{"a.b":10,"a.b":5,"a":{"b":{"$type":"duration","$value":-1}}}}');
  const message = failure(assemble(), /g\."a\.b" повторяется/, /неверное имя g\."a\.b"/, /g\.a\.b: .*длительность/);
  assert.equal(message.trim().split('\n').length, 3);
});

test('Ошибочное объявление типа не создаёт мнимых конфликтов между остальными файлами', t => {
  const { input, assemble } = project(t);
  input({ group: { $type: 'duration', one: 1 } }, 'a.json');
  input({ group: { $type: 'duration', three: 3 } }, 'c.json');
  for (const type of ['number', 'unknown']) {
    input({ group: { $type: type, two: 2 } }, 'b.json');
    const message = failure(assemble(), /b.json.*group/);
    assert.doesNotMatch(message, /c.json|null/);
    assert.equal(message.trim().split('\n').length, 1);
  }
});

test('Одинаковые определения, в том числе из generated, отклоняются без ложных сообщений о зависимостях', t => {
  const { input, assemble } = project(t);
  input({ sys: { size: typed('dimension', 8) } }, 'generated/one.json');
  input({ sys: { size: typed('dimension', 8) }, theme: { gap: '{sys.size}' } });
  const message = failure(assemble(), /all.json.*one.json.*sys.size.*повторно/);
  assert.equal(message.trim().split('\n').length, 1);
});

test('У повторного поля не проверяется случайное значение. Его соседи проверяются независимо', t => {
  const { input, assemble } = project(t);
  for (const repeated of ['"light":"#112233","light":"{g.x}"', '"light":"{g.x}","light":"#112233"',
    '"light":"#112233","light":"red"']) {
    input(`{"g":{"$type":"color","x":{"$value":{${repeated},"dark":"{g.missing}"}}}}`);
    const messages = failure(assemble(), /g.x.\$value.light повторяется/, /g.x.dark.*g.missing/);
    assert.equal(messages.trim().split('\n').length, 2, messages);
  }
  input(`{"g":{"x":{"$type":"shadow","$value":[{
    "offsetX":1,"offsetY":1,"opacity":102,"blur":1,"spread":0,"color":"#000000","color":"{g.x}"
  }]}}}`);
  const messages = failure(assemble(), /g.x.\$value.0.color повторяется/, /g.x\[0\].opacity/);
  assert.equal(messages.trim().split('\n').length, 2, messages);
});

test('Лишняя тема и опечатка в типе не скрывают самостоятельные ошибки значений и ссылок', t => {
  const { input, assemble } = project(t);
  input({
    paint: { ink: typed('color', { light: 'red', dark: '{paint.missing}', day: 'blue' }) },
    data: { $type: 'nummber', first: '{data.missing}', loop: '{data.loop}' },
  });
  failure(assemble(), /ink.day/, /ink.light/, /ink.dark.*paint.missing/,
    /неизвестный тип.*nummber/, /first.*data.missing/, /цикл.*data.loop/);
});

test('У темы допустима ссылка на постоянный цвет через цепочку. Смешение наборов тем и повторный выбор отклоняются', t => {
  const { input, assemble, build } = project(t);
  for (const key of ['light', 'dark']) {
    input({ paint: { $type: 'color', ink: '#123456', alias: '{paint.ink}', bg: { $value: { [key]: '{paint.alias}' } } } });
    assert.equal(build().ds.paint.bg.$value[key], '{ds.paint.alias}');
  }
  input({ paint: {
    $type: 'color', ink: { $value: { light: '#112233' } }, alias: '{paint.ink}',
    bg: { $value: { dark: '{paint.alias}' } }, none: { $value: {} }, bad: { $value: { day: '#113355' } },
  } });
  failure(assemble(), /paint.bg.*набор тем.*paint.ink/, /paint.bg.dark.*постоянный цвет/, /paint.none/, /paint.bad/);
});

test('Отклоняются цели неверного типа, поля тем, слои тени, неизвестные поля стиля и группы', t => {
  const { input, assemble } = project(t);
  input({ text: { body: typed('typography', style) }, paint: { ink: typed('color', { light: '#000000' }) },
    shade: { layer: typed('shadow', [{ ...layer, color: '{text.body}' }]) },
  }, 'source.json');
  input({ mark: {
    small: '{text.body.height}', tone: '{paint.ink.light}', index: '{shade.layer.0}',
    grouping: '{paint}', gap: typed('dimension', '{text.body.weight}'), invalid: '{ds.text.body}',
    untimed: { $type: 'duration', one: '{text.body.size}' }, mixed: 'a{paint.ink}',
  } });
  failure(assemble(), /mark.small.*source.json/, /mark.tone/, /mark.index/, /mark.grouping/,
    /mark.gap.*dimension.*number/, /mark.invalid/, /mark.untimed.one.*duration.*dimension/,
    /mark.mixed/, /shade.layer\[0\].color.*color.*typography/);
});

test('Циклы видны между файлами и во вложенных цветах. Длинные цепочки сохраняются', t => {
  const { input, assemble, build } = project(t);
  input({ sys: { y: '{brand.x}' } }, 'part.json');
  input({ brand: { x: '{sys.y}', ink: typed('color', { light: '{brand.ink}' }) } });
  failure(assemble(), /all.json.*part.json.*цикл.*brand.x.*sys.y/, /цикл.*brand.ink/);
  const links = {};
  for (let i = 0; i < 5000; i++) links['p' + i] = '{brand.p' + (i + 1) + '}';
  input({ brand: { ...links, p5000: typed('number', 100), x: '{brand.p0}' } });
  assert.equal(build().ds.brand.p0, '{ds.brand.p1}');
});

test('При другом входе в базовый цикл роль не создаёт повторного сообщения', t => {
  const { input, assemble } = project(t);
  input({ comp: { a: { b: { x: '{g.a}', role: { red: { x: typed('number', 1) } } } } } }, '0.json');
  input({ g: { b: '{g.a}' } }, '1.json');
  input({ g: { a: '{g.b}' } }, '2.json');
  const messages = failure(assemble('--check'), /2.json.*1.json.*цикл ссылок: g.a → g.b → g.a/);
  assert.doesNotMatch(messages, /при выборе/);
  assert.equal(messages.trim().split('\n').length, 1, messages);
});

test('Ключ role за пределами comp не меняет смысл произвольной группы', t => {
  const { input, build } = project(t);
  const brand = { ui: { text: { role: { link: { ink: typed('color', '#123456') } } } } };
  input({ brand });
  assert.deepEqual(build(), { ds: { brand } });
});

test('Общие участки двух базовых циклов не делают роль источником ошибки', t => {
  const { input, assemble, build, read } = project(t);
  input({ g: { a: typed('color', '#123456') } });
  build();
  const previous = read();
  input({
    comp: { tag: { big: { value: '{g.a}', role: { blue: { value: typed('color', '#0000FF') } } } } },
    g: { $type: 'color', c: '{g.a}', b: '{g.c}', a: { $value: { light: '{g.b}', dark: '{g.c}' } } },
  });
  const messages = failure(assemble(), /g\.a → g\.b → g\.c → g\.a/, /g\.a → g\.c → g\.a/);
  assert.doesNotMatch(messages, /при выборе/);
  assert.equal(read(), previous);
});

test('Роль меняет стиль целиком. Прямая ссылка на роль сохраняется, ссылка на поле следует за стилем', t => {
  const { input, build, assemble } = project(t);
  const typography = { $type: 'typography', body: { $value: style }, bold: { $value: { ...style, weight: 700 } } };
  const small = { label: '{text.body}', icon: '{comp.tag.small.label.line-height}',
    role: { warning: { label: '{text.bold}' } } };
  const badge = { text: '{comp.tag.small.role.warning.label}', gap: '{comp.tag.small.icon}' };
  input({ text: typography, comp: { tag: { small }, badge } });
  const result = build();
  assert.equal(result.ds.comp.badge.text, '{ds.comp.tag.small.role.warning.label}');
  assert.equal(result.ds.comp.tag.small.icon, '{ds.comp.tag.small.label.line-height}');
  small.role = {
    add: { item: '{text.bold}' }, field: { label: { weight: typed('number', 700) } },
    wrong: { label: typed('number', 30) },
  };
  input({ text: typography, comp: { tag: { small }, badge: {} } });
  failure(assemble(), /role.add.item/, /role.field.label.weight/, /role.wrong.label.*typography.*number/);
});

test('Применяются все замены одной роли вместе. Роли разных компонентов не объединяются', t => {
  const { input, assemble } = project(t);
  const first = { x: typed('number', 1), y: '{comp.a.first.x}',
    role: { warn: { x: '{comp.a.first.y}', y: typed('number', 2) }, alert: { x: '{comp.b.second.x}' } } };
  const second = { x: typed('number', 2), role: { alert: { x: '{comp.a.first.x}' } } };
  input({ comp: { a: { first }, b: { second } } });
  success(assemble('--check'));
  first.role.warn.y = '{comp.a.first.x}';
  input({ comp: { a: { first }, b: { second } } });
  failure(assemble(), /цикл.*role.warn.x.*role.warn.y.*при выборе comp\.a\.first\.role\.warn/);
});

test('Роль не может превратить постоянный цвет внутри темы в тематический', t => {
  const { input, assemble } = project(t);
  input({ paint: { $type: 'color',
    accent: { $value: { light: '{comp.item.row.text}' } }, day: { $value: { light: '#765432' } },
  }, comp: { item: { row: { text: typed('color', '#123456'), role: { alt: { text: '{paint.day}' } } } } } });
  failure(assemble(), /paint.accent.light.*постоянный цвет.*role.alt/);
});

test('Ошибка замены обрывает только свою цепочку. Цикл в другой паре свойств той же роли остаётся виден', t => {
  const { input, assemble } = project(t);
  for (const [replacement, reason] of [
    ['"y":{"$type":"dimension","$value":1}', /меняет тип/],
    ['"y":"{missing.gap}"', /missing.gap/],
    ['"y":{"$type":"nummber","$value":10}', /неизвестный тип/],
    ['"y":{"$type":"number","$value":10},"y":{"$type":"number","$value":9}', /повторяется/],
  ]) {
    input(`{"comp":{"tag":{"row":{
      "$type":"number","x":1,"y":"{comp.tag.row.x}","a":1,"b":2,
      "role":{"red":{"x":"{comp.tag.row.y}",${replacement},"a":"{comp.tag.row.b}","b":"{comp.tag.row.a}"}}
    }}}}`);
    const messages = failure(assemble('--check'), reason, /цикл.*role.red.a.*role.red.b/);
    assert.doesNotMatch(messages, /цикл.*role.red.x/);
    assert.equal(messages.trim().split('\n').length, 2, messages);
  }
});

test('Повреждённые или отсутствующие исходники, неверная настройка и параметры команды сохраняют результат', t => {
  const { write, input, path, read, run, assemble } = project(t);
  write('tokens.json', 'прежний');
  failure(assemble(), /tokens/);
  input({ brand: { blank: { $type: 'number' } } });
  failure(assemble(), /хотя бы один токен/);
  input('{', 'broken.json');
  input({ brand: { bad: typed('opacity', -10) } });
  write('.designconfig.json', { prefix: 'Alpha' });
  failure(assemble(), /broken.json.*JSON/, /all.json.*brand.bad/, /designconfig.json/);
  rmSync(path('tokens/broken.json'));
  input({ brand: { gap: typed('dimension', -1.5) } });
  failure(assemble(), /designconfig.json/);
  rmSync(path('.designconfig.json'));
  failure(run('core/scripts/assemble.js'), /assemble.js/);
  for (const option of [['--out'], ['--output'], ['--check', '--output', 'x'], ['--output', '--check']]) {
    failure(assemble(...option), /assemble.js/);
  }
  assert.equal(read(), 'прежний');
});

test('Путь результата не может затронуть авторские данные или оказаться среди исходных токенов', t => {
  const { write, input, read, path, assemble } = project(t);
  input({ brand: { gap: typed('dimension', 1) } });
  write('.designconfig.json', { prefix: 'kit' });
  for (const file of ['components/a.json', 'foundations/a.json', 'docs/page/a.md', 'resources/a.svg', 'core/helper.js']) {
    write(file, 'авторский');
    failure(assemble('--output', file), /вне/);
    assert.equal(read(file), 'авторский');
  }
  for (const file of ['.designconfig.json', 'tokens/all.json', 'tokens/new.json', 'missing/new.json']) {
    failure(assemble('--output', path(file)), /вне|настроек|missing/);
  }
  assert.equal(read('.designconfig.json'), '{"prefix":"kit"}');
  assert.equal(JSON.parse(read('tokens/all.json')).brand.gap.$value, 1);
  assert.ok(!existsSync(path('tokens/new.json')));
});

test('Обычный переход в родительский каталог разрешён для относительного и абсолютного путей', t => {
  const { path, read, write, input, assemble } = project(t);
  input({ brand: { gap: typed('dimension', 1) } });
  write('results/nested/keep', 'сохранить');
  for (const prefix of ['', path('.') + '/']) {
    success(assemble('--output', prefix + 'results/nested/../repeat.json'));
    assert.equal(JSON.parse(read('results/repeat.json')).ds.brand.gap.$value, 1);
    rmSync(path('results/repeat.json'));
  }
});

test('Символические ссылки не позволяют затереть данные или образовать цикл обхода', {
  skip: process.platform === 'win32',
}, t => {
  const { write, input, read, path, assemble } = project(t);
  input({ brand: { gap: typed('dimension', 1) } });
  write('docs/nested/page.md', 'документация');
  symlinkSync('docs/nested', path('alias'));
  failure(assemble('--output', 'alias/../more.json'), /вне docs/);
  write('external/section.md', 'статья');
  symlinkSync('../external', path('docs/team'));
  failure(assemble('--output', 'docs/team/section.md'), /вне docs/);
  symlinkSync('docs', path('manual'));
  failure(assemble('--output', 'manual/team/section.md'), /manual.*символических ссылок/);
  mkdirSync(path('external/work'));
  symlinkSync('external/work', path('work'));
  failure(assemble('--output', 'work/../section.md'), /work.*символических ссылок/);
  assert.equal(read('external/section.md'), 'статья');
  symlinkSync('docs/nested/page.md', path('tokens.json'));
  failure(assemble(), /обычный файл/);
  assert.equal(read(), 'документация');
  symlinkSync('..', path('tokens/back'));
  failure(assemble('--check'), /back.*символических ссылок/);
});

test('Команда не читает именованный канал вместо файла настроек', { skip: process.platform === 'win32' }, t => {
  const { path, input } = project(t);
  input({ kit: { x: typed('number', 1) } });
  const cwd = path('.');
  assert.equal(spawnSync('mkfifo', ['.designconfig.json'], { cwd }).status, 0);
  const attempt = spawnSync(process.execPath, ['core/scripts/assemble.js', '.', '--check'],
    { cwd, encoding: 'utf8', timeout: 5000 });
  failure(attempt, /designconfig.json.*обычный файл/);
});

test('Проверка и запись одинаково обрабатывают глубокие группы', t => {
  const { input, read, assemble } = project(t);
  const nested = depth => '{"g":'.repeat(depth) + '{"$type":"number","x":1}' + '}'.repeat(depth);
  input(nested(2400));
  success(assemble('--check'));
  success(assemble());
  const before = read();
  let value = JSON.parse(before).ds;
  for (let i = 0; i < 2400; i++) value = value.g;
  assert.equal(value.x, 1);
  input(nested(10000));
  const message = failure(assemble('--check'), /глубину/);
  assert.equal(failure(assemble()), message);
  assert.equal(read(), before);
});

test('Сбой записи или замены результата не повреждает прежний файл и не оставляет временные файлы', t => {
  const { path, read, write, input, run } = project(t);
  input({ paint: { ink: typed('color', '#123456') } });
  write('tokens.json', 'эталон');
  for (const method of ['writeFileSync', 'renameSync']) {
    write('fail.mjs', `
      import fs from 'node:fs';
      import { syncBuiltinESMExports } from 'node:module';
      fs.${method} = () => { throw Object.assign(new Error(), {code: 'EIO'}); };
      syncBuiltinESMExports();
    `);
    failure(run('--import', './fail.mjs', 'core/scripts/assemble.js', '.'), /tokens.json.*EIO/);
    assert.equal(read(), 'эталон');
    assert.ok(!readdirSync(path('.')).some(file => file.startsWith('.tokens-')));
  }
});

test('Префикс из единственной настройки применяют только при сборке JSON', t => {
  const { write, input, read, assemble, build } = project(t);
  write('package.json', { type: 'commonjs' });
  input({ signal: { $type: 'duration', delay: 100, fade: '{signal.delay}' } });
  assert.equal(build().ds.signal.fade, '{ds.signal.delay}');
  const original = read();
  for (const prefix of ['', 'Alpha', '1a', 'a.', 'a--b', 'a-', 'a b', 'а', 'a\n', null, ['alpha']]) {
    write('.designconfig.json', { prefix });
    failure(assemble(), /prefix/);
    assert.equal(read(), original);
  }
  for (const bad of ['{', '[]', '{}', '{"name":"Alpha"}', '{"prefix":"ds","name":"Alpha"}',
    '{"prefix":"alpha","pre\\u0066ix":"ds"}']) {
    write('.designconfig.json', bad);
    failure(assemble(), /\.designconfig\.json/);
    assert.equal(read(), original);
  }
  write('.designconfig.json', { prefix: 'a-2' });
  assert.equal(build()['a-2'].signal.fade, '{a-2.signal.delay}');
});
