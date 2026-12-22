import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import typeRoles from '../core/foundations/typography/rules/typography-roles.json' with { type: 'json' };
import { scaleRules } from '../core/scripts/design.js';
import { typeScale } from '../core/foundations/typography/scripts/typography.js';
import { customScale } from './values.js';

const typeRules = scaleRules('typography', 'ds');

test('Для пяти ролей Material есть по три размера в обоих вариантах', () => {
  const type = customScale();
  const scale = typeScale(type, typeRoles, typeRules);
  assert.deepEqual(Object.keys(typeRoles).sort(), ['body', 'display', 'headline', 'label', 'title']);
  assert.deepEqual(typeRules.sizesDescending, ['large', 'medium', 'small']);
  assert.deepEqual(scale.map(group => group.prefix), ['ds.sys.typescale', 'ds.sys.typescale.emphasized']);
  assert.equal(Object.keys(type).length, 30);
});

test('Таблица типографики описывает все сочетания ролей и размеров', () => {
  const guide = readFileSync('core/docs/foundations/typography/README.md', 'utf8');
  const [header, , ...rows] = guide.split('\n').filter(line => line.startsWith('|'))
    .map(line => line.split('|').slice(1, -1).map(cell => cell.trim().replaceAll('`', '')));
  assert.deepEqual(header.slice(1), typeRules.sizesDescending);
  assert.deepEqual(rows.map(([role]) => role).sort(), Object.keys(typeRoles).sort());
  for (const [role, ...names] of rows) {
    assert.equal(names.length, typeRules.sizesDescending.length, role);
    assert.ok(names.every(Boolean), role);
  }
});

test('В разных ролях кегли могут совпадать, в паре может различаться интервал', () => {
  const tokens = customScale();
  const scale = typeScale(tokens, typeRoles, typeRules);
  assert.equal(scale.flatMap(group => group.styles).length, 30);
});

test('Шкала отклоняет пропуски, лишние токены, неверные числа и нарушения порядка размеров', () => {
  const tokens = customScale();
  const id = 'ds.sys.typescale.body-medium';
  const { [id]: original, ...rest } = tokens;
  const check = values => typeScale(values, typeRoles, typeRules);
  assert.throws(() => check(rest), /body-medium/);
  assert.throws(() => check({ ...tokens, unknown: original }), /unknown/);
  for (const [change, error] of [
    [{ size: 0 }, /size/], [{ 'line-height': 14 }, /line-height/],
    [{ weight: 0 }, /weight/], [{ weight: 1001 }, /weight/],
    [{ tracking: null }, /tracking/], [{ tracking: Infinity }, /tracking/],
    [{ size: 17 }, /меньше/], [{ size: 18 }, /меньше/],
  ]) {
    assert.throws(() => check({ ...rest, [id]: { ...original, ...change } }), error);
  }
});

test('Усиление сохраняет кегль и высоту строки и увеличивает насыщенность', () => {
  const tokens = customScale();
  const id = 'ds.sys.typescale.emphasized.body-medium';
  for (const [field, value] of [['size', 16], ['line-height', 23], ['weight', 400], ['weight', 300]]) {
    const changed = { ...tokens, [id]: { ...tokens[id], [field]: value } };
    assert.throws(() => typeScale(changed, typeRoles, typeRules), new RegExp(`emphasized.body-medium.*${field}`));
  }
});

test('Высота строки определяется типографикой без сведений об иконках', () => {
  const tokens = customScale();
  for (const { prefix } of Object.values(typeRules.variants)) {
    const style = tokens[`${prefix}.body-small`];
    style['line-height'] = style.size;
  }
  assert.doesNotThrow(() => typeScale(tokens, typeRoles, typeRules));
});
