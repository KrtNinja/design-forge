import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import roles from '../docs/spacing/spacing-roles.json' with { type: 'json' };
import rules from '../docs/spacing/spacing.rules.json' with { type: 'json' };
import { spacingDistances } from '../examples/spacing.js';

const check = (steps, assignments = roles) => spacingDistances(steps, assignments, rules);

// Для другой шкалы нужны только выбранный шаг и правила из docs/.
function customScale(base = 1.5) {
  return rules.percentages.map(percent => ({
    id: rules.prefix + percent,
    units: base * percent / 100,
  }));
}

test('В базовой шкале у каждой роли есть значение по правилам Strict', () => {
  const steps = JSON.parse(readFileSync(new URL('../docs/spacing/spacing.json', import.meta.url)));
  const distances = check(steps);
  for (const { id, token } of roles) {
    assert.equal(distances[id], steps.find(step => step.id === token).units, id);
  }
});

test('Шкалу можно составить по правилам без файла значений, включая шаги без роли', () => {
  const steps = customScale();
  assert.equal(steps.length, 18);
  assert.deepEqual(steps[0], { id: 'ds.sys.measurement.space0', units: 0 });
  assert.deepEqual(steps.at(-1), { id: 'ds.sys.measurement.space900', units: 13.5 });
  assert.equal(check(steps).joint, 0);
  assert.equal(steps.find(step => step.id === rules.prefix + 25).units, 0.375);
  assert.doesNotThrow(() => check(customScale(1.6)));
});

test('Проверка указывает на неверное имя, пропуск, повтор, лишний шаг или нарушение порядка', () => {
  const steps = customScale();
  const last = steps.at(-1);
  assert.throws(() => check({}), /массив.*id.*units/);
  assert.throws(() => check([null]), /полное имя токена/);
  assert.throws(() => check(steps.slice(0, -1)), /Добавьте токен .*space900/);
  assert.throws(() => check([...steps, last]), /space900 повторяется/);
  assert.throws(() => check([...steps, { id: 'unknown', units: 1 }]), /Лишний токен unknown/);
  assert.throws(() => check(steps.toReversed()), /позиции 1.*space0/);
});

test('Базовый шаг положителен, каждый токен сохраняет свою долю без округления', () => {
  const steps = customScale();
  const replace = (percent, units) => steps.map(step =>
    step.id === rules.prefix + percent ? { ...step, units } : step);
  assert.throws(() => check(customScale(0)), /space100.*больше нуля/);
  assert.throws(() => check(steps.filter(step => step.id !== rules.prefix + 100)), /space100/);
  for (const units of [-1, null, '1', NaN, Infinity, undefined]) {
    assert.throws(() => check(replace(25, units)), /space25.*units/);
  }
  for (const percent of [0, 25, 50, 200, 450, 900]) {
    const invalid = percent === 25 ? 0.38 : 1;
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
