import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import { contents, project } from './product.js';
import { parameters } from './values.js';

const { bin } = JSON.parse(readFileSync('package.json', 'utf8'));
const cli = resolve(bin['design-forge']);

function run(cwd, args, error) {
  const { status, stderr, stdout } = spawnSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8' });
  assert.equal(status, error ? 1 : 0, stderr);
  if (error) {
    assert.match(stderr, error);
    assert.equal(stdout, '');
  } else {
    assert.equal(stderr, '');
    assert.ok(stdout);
  }
}

test('Команды из README проверяют проект до первой сборки и дают тот же JSON, что и отдельное ядро', t => {
  const { cwd, path, write, read, run: core } = project(t);
  const guide = readFileSync('README.md', 'utf8').split('#### Проверка и сборка через npm')[1];
  const { scripts } = JSON.parse(guide.match(/```json\s+([^]*?)```/)[1]);
  assert.deepEqual(scripts, { build: 'design-forge build design', check: 'design-forge check design' });
  const dir = path('design');
  for (const [name, data] of Object.entries(parameters())) write('design/foundations/' + name + '.json', data);
  write('design/tokens/comp/nested/badge.json', { comp: { badge: { gap: '{sys.measurement.space150}' } } });
  for (const prefix of ['alpha', 'beta']) {
    write('design/.designconfig.json', { prefix });
    const before = contents(dir);
    run(cwd, ['check', 'design']);
    assert.deepEqual(contents(dir), before);
    run(cwd, ['build', 'design']);
    const result = read('design/tokens.json');
    assert.equal(JSON.parse(result)[prefix].comp.badge.gap, `{${prefix}.sys.measurement.space150}`);
    assert.ok(!existsSync(path('design/tokens.css')));
    const generated = contents(path('design/tokens/generated'));
    core('generate', 'design');
    core('assemble', 'design');
    assert.deepEqual(generated, contents(path('design/tokens/generated')));
    assert.equal(result, read('design/tokens.json'));
  }
});

test('Одной основы достаточно без tokens/. Проверка игнорирует прошлую сборку и не пишет файлы', t => {
  const { cwd, path, write, read } = project(t);
  const dir = path('моя тема');
  write('моя тема/foundations/spacing.json', { space100: 6 });
  run(cwd, ['check', 'моя тема']);
  assert.deepEqual(readdirSync(dir), ['foundations']);
  run(cwd, ['build', 'моя тема']);
  assert.equal(JSON.parse(read('моя тема/tokens.json')).ds.sys.measurement.space150, 9);
  write('моя тема/tokens/generated/spacing.json', '{');
  write('моя тема/foundations/spacing.json', { space100: 8 });
  const before = contents(dir);
  run(dir, ['check']);
  assert.deepEqual(contents(dir), before);
  run(dir, ['build']);
  assert.equal(JSON.parse(read('моя тема/tokens/generated/spacing.json')).sys.measurement.space150, 12);
  assert.equal(JSON.parse(read('моя тема/tokens.json')).ds.sys.measurement.space150, 12);
});

test('Без foundations/ достаточно авторских токенов. Путь по умолчанию — текущая папка', t => {
  const { path, write, read } = project(t);
  const dir = path('design');
  const motion = { $type: 'duration', fade: 150 };
  write('design/tokens/brand/generated/custom.json', { motion });
  run(dir, ['check']);
  assert.deepEqual(readdirSync(dir), ['tokens']);
  run(dir, ['build']);
  assert.deepEqual(JSON.parse(read('design/tokens.json')), { ds: { motion } });
  assert.ok(!existsSync(path('design/tokens/generated')));
});

test('Обе команды выявляют ошибки до записи. Старая генерация не скрывает пропавшую цель ссылки', t => {
  const { path, write } = project(t);
  const dir = path('design');
  const spacing = 'design/foundations/spacing.json';
  const author = 'design/tokens/own.json';
  write(spacing, { space100: 8 });
  write(author, { own: { gap: '{sys.measurement.space100}' } });
  run(dir, ['build']);

  function reject(pattern) {
    const before = contents(dir);
    for (const command of ['check', 'build']) {
      run(dir, [command], pattern);
      assert.deepEqual(contents(dir), before);
    }
  }
  write(spacing, { space100: 0 });
  reject(/space100/);
  write('design/foundations/shape.json', parameters().shape);
  rmSync(path(spacing));
  reject(/own.gap.*нет токена.*sys.measurement.space100/);
  write(author, { own: { $type: 'duration', gap: '{sys.shape.corner.small}' } });
  reject(/own.gap.*duration.*radius/);
  write(author, { sys: { shape: { corner: { small: 8 } } } });
  reject(/sys.shape.corner.small.*повторно/);
});

test('Ошибки вызова и посторонний файл в generated/ сохраняют данные', t => {
  const { path, write } = project(t);
  const dir = path('design');
  write('design/foundations/spacing.json', { space100: 8 });
  write('design/tokens/generated/own.json', '{}');
  write('design/tokens.json', 'предыдущая сборка');
  const before = contents(dir);
  run(dir, ['build'], /own.json.*посторонний/);
  for (const args of [[], ['generate'], ['build', '--css'], ['check', '.', 'лишнее']]) {
    run(dir, args, /design-forge/);
  }
  assert.deepEqual(contents(dir), before);
});

test('После удаления foundations/ сборка убирает прошлые результаты и сохраняет авторские токены', t => {
  const { cwd, path, read, write, run: core } = project(t);
  const own = { motion: { $type: 'duration', fade: 150 } };
  write('tokens/own.json', own);
  write('foundations/spacing.json', { space100: 6 });
  run(cwd, ['build']);
  rmSync(path('foundations'), { recursive: true });
  run(cwd, ['check']);
  assert.ok(existsSync(path('tokens/generated/spacing.json')));
  write('tokens/generated/other.json', '{}');
  run(cwd, ['build'], /other.json.*посторонний/);
  assert.equal(read('tokens/generated/other.json'), '{}');
  rmSync(path('tokens/generated/other.json'));
  run(cwd, ['build']);
  assert.deepEqual(readdirSync(path('tokens')), ['own.json']);
  assert.deepEqual(JSON.parse(read('tokens.json')), { ds: own });
  core('assemble', '.', '--output', 'repeat.json');
  assert.equal(read('tokens.json'), read('repeat.json'));
});
