import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import rules from '../core/spacing/spacing.rules.json' with { type: 'json' };
import { parseSpacing, spacingScale } from '../core/spacing/spacing.js';

const baseId = 'ds.sys.measurement.space100';
const scale = size => spacingScale({ [baseId]: size }, rules);

test('Шкала из опубликованных данных содержит токен для каждого процента', () => {
  const settings = parseSpacing(readFileSync(new URL('../example/design/spacing.json', import.meta.url), 'utf8'));
  const tokens = spacingScale(settings, rules);
  assert.equal(tokens[baseId], settings[baseId]);
  assert.deepEqual(new Set(Object.keys(tokens)), new Set(rules.percentages.map(p => rules.prefix + p)));
});

test('Одно значение задаёт всю шкалу без округления дробных шагов', () => {
  const tokens = scale(6);
  assert.equal(Object.keys(tokens).length, 18);
  assert.equal(tokens['ds.sys.measurement.space0'], 0);
  assert.equal(tokens['ds.sys.measurement.space25'], 1.5);
  assert.equal(tokens[baseId], 6);
  assert.equal(tokens['ds.sys.measurement.space900'], 54);
  assert.ok(!Object.hasOwn(tokens, 'ds.sys.measurement.space137'));
  const fractional = scale(6.5);
  assert.equal(fractional['ds.sys.measurement.space150'], 9.75);
  assert.equal(fractional['ds.sys.measurement.space200'], 13);
});

test('В файле значений нужен только базовый шаг с полным именем', () => {
  for (const invalid of [null, 8, [], [{ id: baseId, size: 8 }], {}, { space100: 8 },
    { [baseId]: 8, 'ds.sys.measurement.space50': 4 }]) {
    assert.throws(() => spacingScale(invalid, rules), /spacing.json.*объект.*ds\.sys\.measurement\.space100/);
  }
  const source = '{"ds.sys.measurement.space100": 6, "ds.sys.measurement.space100": 8}';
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

test('Состав шкалы задают проценты из правил, порядок произвольный', () => {
  const from = percentages => spacingScale({ [baseId]: 6 }, { ...rules, percentages });
  assert.deepEqual(from([100, 0, 325]), {
    'ds.sys.measurement.space0': 0, [baseId]: 6, 'ds.sys.measurement.space325': 19.5,
  });
  for (const invalid of [null, [0], [100], [0, 100, -1], [0, 100, 25.5], [0, 100, '25'], [0, 100, 100]]) {
    assert.throws(() => from(invalid), /spacing.rules.json.*percentages/);
  }
});
