import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { iconScale, parseIcons } from '../core/icons/icons.js';
import rules from '../core/icons/icons.rules.json' with { type: 'json' };
import roles from '../core/icons/icon-roles.json' with { type: 'json' };
import typeRules from '../core/typography/typography.rules.json' with { type: 'json' };
import { icons, iconTokens } from './values.js';

const scale = tokens => iconScale(tokens, roles, rules);

test('По руководству можно составить шкалу без данных продукта и перенести её в tokens.json', () => {
  const block = path => readFileSync(path, 'utf8').split('```json')[1].split('```')[0];
  const values = parseIcons(block('core/icons/icons.md'));
  assert.deepEqual(scale(values), icons);
  const output = JSON.parse(block('core/tokens.md')).ds.sys.icon;
  assert.deepEqual(Object.keys(output).sort(), ['body', 'compact', 'standalone']);
  for (const [key, { id, size, scaleWithText }] of Object.entries(icons)) {
    assert.equal(id, 'ds.sys.icon.' + key);
    assert.equal(output[key], size);
    assert.equal(scaleWithText, key !== 'standalone');
  }
  for (const key of Object.values(typeRules.icons)) assert.equal(icons[key].scaleWithText, true);
});

test('Размеры выбирает продукт. Порядок ключей, совпадение и дробные значения допустимы', () => {
  const values = { 'ds.sys.icon.standalone': 20, 'ds.sys.icon.body': 20, 'ds.sys.icon.compact': 15.375 };
  const custom = scale(values);
  assert.equal(custom.compact.size, 15.375);
  assert.deepEqual(Object.keys(custom), Object.keys(roles));
  assert.equal(custom.body.size, custom.standalone.size);
  assert.notEqual(custom.body.scaleWithText, custom.standalone.scaleWithText);
});

test('Каждый размер обязателен, положителен и задан ровно один раз', () => {
  for (const data of [null, 8, [], '']) assert.throws(() => scale(data), /icons.json.*объект/);
  for (const id of Object.keys(iconTokens)) {
    const { [id]: original, ...rest } = iconTokens;
    assert.throws(() => scale(rest), error => error.message.includes(id));
    for (const invalid of [0, -1, null, '16', true, NaN, Infinity, { size: original }]) {
      assert.throws(() => scale({ ...rest, [id]: invalid }), error => error.message.includes(id) && /больше нуля/.test(error.message));
    }
  }
  assert.throws(() => scale({ ...iconTokens, scaleWithText: false }), /Лишние.*scaleWithText/);
  assert.throws(() => parseIcons('{"ds.sys.icon.body": 18, "ds.sys.icon.bod\\u0079": 22}'), /body повторяется/);
  for (const change of [{ name: '' }, { scaleWithText: 'true' }]) {
    const changed = { ...roles, body: { ...roles.body, ...change } };
    assert.throws(() => iconScale(iconTokens, changed, rules), /body.*icon-roles.json/);
  }
});
