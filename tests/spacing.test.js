import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import roles from '../docs/spacing/spacing-roles.json' with { type: 'json' };
import rules from '../docs/spacing/spacing.rules.json' with { type: 'json' };
import { parseSpacing, spacingDistances, spacingScale } from '../examples/spacing.js';

const baseId = 'ds.sys.measurement.space100';
const scale = size => spacingScale({ [baseId]: size }, rules);

test('Каждая роль получает размер по полному имени вычисленного токена', () => {
  const settings = parseSpacing(readFileSync(new URL('../docs/spacing/spacing.json', import.meta.url), 'utf8'));
  const tokens = spacingScale(settings, rules);
  const distances = spacingDistances(tokens, roles, rules);
  for (const { id, token } of roles) {
    assert.equal(distances[id], tokens[token], id);
  }
});

test('Одно значение задаёт всю шкалу, включая шаги без роли', () => {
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

test('У ролей есть имена, назначения и ссылки на токены, стык частей остаётся нулевым', () => {
  const validate = assignments => spacingDistances(scale(6), assignments, rules);
  const [first, ...rest] = roles;
  assert.throws(() => validate({}), /массив ролей/);
  assert.throws(() => validate([...roles, first]), /повторяется в spacing-roles.json/);
  for (const [change, error] of [
    [{ id: '1 invalid' }, /имя роли/], [{ token: 'missing' }, /Нет токена missing/],
    [{ token: 'space100' }, /Нет токена space100/], [{ token: 'toString' }, /Нет токена toString/],
    [{ token: 'ds.sys.measurement.space137' }, /space137.*spacing.rules.json/],
    [{ use: '  ' }, /назначение/], [{ use: 1 }, /назначение/],
  ]) {
    assert.throws(() => validate([{ ...first, ...change }, ...rest]), error);
  }
  for (const name of [rules.zeroRole, ...rules.increasingRoles]) {
    assert.throws(() => validate(roles.filter(r => r.id !== name)), new RegExp(`Добавьте роль ${name}`));
  }
  assert.throws(() => validate(roles.map(role =>
    role.id === rules.zeroRole ? { ...role, token: rules.prefix + 25 } : role)), /joint.*нулевым/);
});

test('Промежутки от пары элементов до разделов строго возрастают', () => {
  const order = rules.increasingRoles;
  for (let i = 1; i < order.length; i++) {
    const smaller = roles.find(role => role.id === order[i - 1]);
    const larger = roles.find(role => role.id === order[i]);
    for (const token of [smaller.token, larger.token]) {
      const changed = roles.map(role => {
        if (role === smaller) return { ...role, token };
        if (role === larger) return { ...role, token: smaller.token };
        return role;
      });
      assert.throws(() => spacingDistances(scale(6), changed, rules), new RegExp(`${smaller.id} должен быть меньше ${larger.id}`));
    }
  }
});
