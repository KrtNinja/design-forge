import assert from 'node:assert/strict';
import test from 'node:test';
import typeRoles from '../core/typography/typography-roles.json' with { type: 'json' };
import typeRules from '../core/typography/typography.rules.json' with { type: 'json' };
import { typeScale } from '../core/typography/typography.js';
import { customScale, icons } from './values.js';

test('Для пяти ролей Material есть по три размера в обоих вариантах', () => {
  const type = customScale();
  const scale = typeScale(type, typeRoles, typeRules, icons);
  assert.deepEqual(Object.keys(typeRoles).sort(), ['body', 'display', 'headline', 'label', 'title']);
  assert.deepEqual(typeRules.sizesDescending, ['large', 'medium', 'small']);
  assert.deepEqual(scale.map(group => group.prefix), ['ds.sys.typescale', 'ds.sys.typescale.emphasized']);
  assert.equal(Object.keys(type).length, 30);
});

test('В разных ролях кегли могут совпадать, в паре может различаться интервал', () => {
  const tokens = customScale();
  const scale = typeScale(tokens, typeRoles, typeRules, icons);
  assert.equal(scale.flatMap(group => group.styles).length, 30);
});

test('Шкала отклоняет пропуски, лишние токены, неверные числа и нарушения порядка размеров', () => {
  const tokens = customScale();
  const id = 'ds.sys.typescale.body-medium';
  const { [id]: original, ...rest } = tokens;
  const check = values => typeScale(values, typeRoles, typeRules, icons);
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
    assert.throws(() => typeScale(changed, typeRoles, typeRules, icons), new RegExp(`emphasized.body-medium.*${field}`));
  }
});

test('Высота строки должна вмещать указанную в правилах иконку', () => {
  const tokens = customScale();
  for (const [style, icon] of Object.entries(typeRules.icons)) {
    const rules = { ...typeRules, icons: { [style]: icon } };
    const line = tokens[`${rules.variants.base.prefix}.${style}`]['line-height'];
    const check = size => typeScale(tokens, typeRoles, rules, { [icon]: { size } });
    assert.doesNotThrow(() => check(line));
    for (const size of [undefined, line + 1]) assert.throws(() => check(size), new RegExp(`${style}.*${icon}`));
  }
});
