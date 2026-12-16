import assert from 'node:assert/strict';
import test from 'node:test';
import steps from '../docs/spacing/spacing.json' with { type: 'json' };
import roles from '../docs/spacing/spacing-roles.json' with { type: 'json' };
import rules from '../docs/spacing/spacing.rules.json' with { type: 'json' };
import { spacingDistances } from '../examples/spacing.js';

test('Шкала содержит все системные токены Material Design 3', () => {
  const names = [0, 25, 50, 75, 100, 125, 150, 175, 200, 250, 300, 400, 450, 500, 600, 700, 800, 900];
  assert.deepEqual(steps.map(step => step.id), names.map(n => 'ds.sys.measurement.space' + n));
});

test('Для каждой роли задано расстояние по правилам Strict', () => {
  const distances = spacingDistances(steps, roles, rules);
  for (const { id, token } of roles) {
    assert.match(id, /^[a-z][a-z-]*$/);
    assert.equal(distances[id], steps.find(step => step.id === token).units, id);
  }
});

test('Проверка обнаруживает повторы, неверные ссылки и недопустимые расстояния', () => {
  assert.throws(() => spacingDistances([...steps, steps[0]], roles, rules), /повторяется в spacing.json/);
  assert.throws(() => spacingDistances(steps, [...roles, roles[0]], rules), /повторяется в spacing-roles.json/);
  const missing = { ...roles[0], token: 'missing' };
  assert.throws(() => spacingDistances(steps, [missing], rules), /Нет токена missing/);
  for (const units of [-1, null, '1']) {
    const invalid = [{ ...steps[0], units }, ...steps.slice(1)];
    assert.throws(() => spacingDistances(invalid, roles, rules), /Проверьте значение/);
  }
  const reversed = { ...rules, increasingRoles: rules.increasingRoles.toReversed() };
  assert.throws(() => spacingDistances(steps, roles, reversed), /должен быть меньше/);
});
