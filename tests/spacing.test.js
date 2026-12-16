import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import roles from '../docs/spacing/spacing-roles.json' with { type: 'json' };
import rules from '../docs/spacing/spacing.rules.json' with { type: 'json' };
import { parseSpacing, spacingDistances } from '../examples/spacing.js';

const check = (tokens, assignments = roles) => spacingDistances(tokens, assignments, rules);

// Для другой шкалы нужны только выбранный шаг и правила из docs/.
function customScale(base = 6) {
  return Object.fromEntries(rules.percentages.map(percent => [rules.prefix + percent, base * percent / 100]));
}

test('Каждая роль получает размер по полному имени токена', () => {
  const tokens = parseSpacing(readFileSync(new URL('../docs/spacing/spacing.json', import.meta.url), 'utf8'));
  const distances = check(tokens);
  for (const { id, token } of roles) {
    assert.equal(distances[id], tokens[token], id);
  }
});

test('Шкалу можно составить по правилам без файла значений, включая шаги без роли', () => {
  const tokens = customScale();
  assert.equal(Object.keys(tokens).length, 18);
  assert.equal(tokens['ds.sys.measurement.space0'], 0);
  assert.equal(tokens['ds.sys.measurement.space25'], 1.5);
  assert.equal(tokens['ds.sys.measurement.space900'], 54);
  assert.equal(check(tokens).joint, 0);
  assert.doesNotThrow(() => check(customScale(6.4)));
});

test('Шкала отклоняет массив, короткие имена, пропуск и лишние ключи', () => {
  const tokens = customScale();
  const { 'ds.sys.measurement.space900': last, ...rest } = tokens;
  for (const invalid of [null, 8, [{ id: 'ds.sys.measurement.space100', size: 8 }]]) {
    assert.throws(() => check(invalid), /spacing.json.*объект/);
  }
  assert.throws(() => check(rest), /Добавьте токен .*space900/);
  assert.throws(() => check({ ...rest, space900: last }), /Добавьте токен ds.sys.measurement.space900/);
  assert.throws(() => check({ ...tokens, unknown: 1 }), /Лишний токен unknown/);
});

test('Повтор ключа в файле не может незаметно заменить значение', () => {
  const source = '{"ds.sys.measurement.space100": 6, "ds.sys.measurement.space100": 8}';
  assert.throws(() => parseSpacing(source), /space100 повторяется в spacing.json/);
});

test('Базовый шаг положителен, каждый токен сохраняет свою долю без округления', () => {
  const tokens = customScale();
  const replace = (percent, size) => ({ ...tokens, [rules.prefix + percent]: size });
  assert.throws(() => check(customScale(0)), /space100.*больше нуля/);
  assert.throws(() => check({}), /space100/);
  for (const size of [-1, null, '1', NaN, Infinity, undefined, { size: 1.5 }]) {
    assert.throws(() => check(replace(25, size)), /space25.*число/);
  }
  for (const percent of [0, 25, 50, 200, 450, 900]) {
    const invalid = percent === 25 ? 2 : 1;
    assert.throws(() => check(replace(percent, invalid)), new RegExp(`space${percent} .* ${percent}%.*space100`));
  }
});

test('У ролей есть имена, назначения и ссылки на токены, стык частей остаётся нулевым', () => {
  const validate = assignments => check(customScale(), assignments);
  const [first, ...rest] = roles;
  assert.throws(() => validate({}), /массив ролей/);
  assert.throws(() => validate([...roles, first]), /повторяется в spacing-roles.json/);
  for (const [change, error] of [
    [{ id: '1 invalid' }, /имя роли/], [{ token: 'missing' }, /Нет токена missing/],
    [{ token: 'space100' }, /Нет токена space100/], [{ token: 'toString' }, /Нет токена toString/],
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
      assert.throws(() => check(customScale(), changed), new RegExp(`${smaller.id} должен быть меньше ${larger.id}`));
    }
  }
});
