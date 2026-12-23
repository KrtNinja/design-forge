import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { scaleRules } from '../core/scripts/design.js';
import { parseSpacing, spacingScale } from '../core/foundations/spacing/scripts/spacing.js';

const rules = scaleRules('spacing');

const baseId = 'space100';
const scale = size => spacingScale({ [baseId]: size }, rules);

test('Шкала из файла продукта содержит токен для каждого процента', () => {
  const settings = parseSpacing('{"space100": 7.5}');
  const tokens = spacingScale(settings, rules);
  assert.equal(tokens[baseId], settings[baseId]);
  assert.deepEqual(new Set(Object.keys(tokens)), new Set(rules.percentages.map(p => rules.prefix + p)));
});

test('Одно значение задаёт всю шкалу без округления дробных шагов', () => {
  const tokens = scale(6);
  assert.equal(Object.keys(tokens).length, 18);
  assert.equal(tokens['space0'], 0);
  assert.equal(tokens['space25'], 1.5);
  assert.equal(tokens[baseId], 6);
  assert.equal(tokens['space900'], 54);
  assert.ok(!Object.hasOwn(tokens, 'space137'));
  const fractional = scale(6.5);
  assert.equal(fractional['space150'], 9.75);
  assert.equal(fractional['space200'], 13);
});

test('В файле значений нужен только базовый шаг', () => {
  for (const invalid of [null, 8, [], [{ id: baseId, size: 8 }], {}, { 'sys.measurement.space100': 8 },
    { [baseId]: 8, 'space50': 4 }]) {
    assert.throws(() => spacingScale(invalid, rules), /spacing.json.*объект.*space100/);
  }
  const source = '{"space100": 6, "space100": 8}';
  assert.throws(() => parseSpacing(source), /space100 повторяется в spacing.json/);
});

test('Базовый шаг и все ненулевые размеры должны быть положительными конечными числами', () => {
  for (const size of [0, -1, null, '1', NaN, Infinity, undefined, { size: 1.5 }]) {
    assert.throws(() => scale(size), /space100.*число больше нуля/);
  }
  for (const size of [Number.MIN_VALUE, Number.MAX_VALUE]) {
    assert.throws(() => scale(size), /space100.*не удалось вычислить/);
  }
});

test('Шкала идёт по возрастанию независимо от порядка процентов в правилах', () => {
  const from = percentages => spacingScale({ [baseId]: 6 }, { ...rules, percentages });
  assert.deepEqual(Object.entries(from([100, 0, 325])), [
    ['space0', 0], [baseId, 6], ['space325', 19.5],
  ]);
  for (const invalid of [null, [0], [100], [0, 100, -1], [0, 100, 25.5], [0, 100, '25'], [0, 100, 100]]) {
    assert.throws(() => from(invalid), /spacing.rules.json.*percentages/);
  }
});

function input(t, step) {
  const dir = mkdtempSync(join(tmpdir(), 'spacing-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'spacing.json');
  writeFileSync(file, JSON.stringify({ [baseId]: step }, null, 2) + '\n');
  return file;
}

function check(...args) {
  return spawnSync(process.execPath, ['core/scripts/check.js', ...args], { encoding: 'utf8' });
}

test('С --show команда выводит всю шкалу по порядку без округления и изменения файла', t => {
  const step = 7.125;
  const file = input(t, step);
  const original = readFileSync(file, 'utf8');
  const success = `${file} — проверка пройдена\n`;
  const plain = check(file);
  assert.equal(plain.status, 0, plain.stderr);
  assert.equal(plain.stdout, success);

  const shown = check(file, '--show');
  const lines = rules.percentages.toSorted((a, b) => a - b)
    .map(percent => `sys.measurement.${rules.prefix}${percent} ${step * percent / 100}\n`);
  assert.equal(shown.status, 0, shown.stderr);
  assert.equal(shown.stdout, lines.join('') + success);
  assert.equal(readFileSync(file, 'utf8'), original);
});

test('При переполнении или ошибке в аргументах команда не выводит даже часть шкалы', t => {
  const file = input(t, Number.MAX_VALUE);
  const original = readFileSync(file, 'utf8');
  const usage = /node core\/scripts\/check\.js foundations\/spacing\.json \[--show\]/;
  for (const [args, reason] of [
    [[file, '--show'], /space100.*не удалось вычислить/],
    [[file, '--all'], usage],
    [[file, '--show', '--show'], usage],
    [['spacing', '--show', file], usage],
    [['shape', file, '--show'], usage],
  ]) {
    const result = check(...args);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, reason);
    assert.equal(readFileSync(file, 'utf8'), original);
  }
});
