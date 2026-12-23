import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { elevationScale, parseElevation } from '../core/foundations/elevation/scripts/elevation.js';
import rules from '../core/foundations/elevation/rules/elevation.rules.json' with { type: 'json' };

const settings = { shadowScale: 1.25, keyOpacity: 22.5, ambientOpacity: 9, scrimOpacity: 35.5 };
const scale = changes => elevationScale({ ...settings, ...changes }, rules);

test('Высоты постоянны, оба слоя масштабируются без округления, у нулевого уровня тени нет', () => {
  const tokens = scale();
  assert.deepEqual(tokens, scale());
  assert.deepEqual(tokens.elevation, { level0: 0, level1: 1, level2: 3, level3: 6, level4: 8, level5: 12 });
  assert.deepEqual(Object.keys(tokens.elevation), Object.keys(tokens.shadow));
  assert.deepEqual(tokens.opacity, { scrim: 35.5 });
  assert.deepEqual(tokens.shadow.level0, []);
  assert.deepEqual(tokens.shadow.level2, [
    { offsetX: 0, offsetY: 1.25, blur: 2.5, spread: 0, opacity: 22.5 },
    { offsetX: 0, offsetY: 2.5, blur: 7.5, spread: 2.5, opacity: 9 },
  ]);
  const other = scale({ shadowScale: 0.625, keyOpacity: 0, ambientOpacity: 100 });
  assert.deepEqual(other.elevation, tokens.elevation);
  assert.deepEqual(other.opacity, tokens.opacity);
  for (const [id, layers] of Object.entries(tokens.shadow)) {
    assert.equal(layers.length, id === 'level0' ? 0 : 2);
    layers.forEach(({ offsetX, offsetY, blur, spread, opacity }, i) => {
      assert.equal(offsetX, 0);
      assert.equal(opacity, i ? 9 : 22.5);
      assert.deepEqual(other.shadow[id][i], {
        offsetX: 0, offsetY: offsetY / 2, blur: blur / 2, spread: spread / 2, opacity: i ? 100 : 0,
      });
    });
  }
});

test('По исходным данным из руководства получаются опубликованные в описании токены', () => {
  const block = file => readFileSync(file, 'utf8').split('```json')[1].split('```')[0];
  const input = parseElevation(block('core/foundations/elevation/README.md'));
  const actual = elevationScale(input, rules);
  assert.deepEqual(actual.opacity, { scrim: 28 });
  assert.equal(actual.elevation.level2, 3);
  assert.deepEqual(actual.shadow.level0, []);
  assert.deepEqual(actual.shadow.level2, [
    { offsetX: 0, offsetY: 0.75, blur: 1.5, spread: 0, opacity: 24 },
    { offsetX: 0, offsetY: 1.5, blur: 4.5, spread: 1.5, opacity: 12 },
  ]);
});

test('В файле нужны все четыре числовых параметра без повторов и дополнительных ключей', () => {
  for (const input of [null, [], 1]) assert.throws(() => elevationScale(input, rules), /объект/);
  assert.throws(() => scale({ offsetY: 4 }), /offsetY/);
  for (const key of Object.keys(settings)) {
    const { [key]: removed, ...rest } = settings;
    assert.throws(() => elevationScale(rest, rules), new RegExp(key));
    for (const invalid of ['1', null, false, {}, Infinity, NaN]) {
      assert.throws(() => scale({ [key]: invalid }), new RegExp(key));
    }
    assert.throws(() => parseElevation(`{"${key}": 1, "${key}": 2}`), new RegExp(key + ' повторяется'));
  }
});

test('Проверка различает границы непрозрачности тени и затемнения и обнаруживает переполнение', () => {
  for (const shadowScale of [0, -1, Number.MAX_VALUE]) assert.throws(() => scale({ shadowScale }), /shadowScale/);
  for (const key of ['keyOpacity', 'ambientOpacity', 'scrimOpacity']) {
    for (const value of [-0.01, 100.01]) assert.throws(() => scale({ [key]: value }), new RegExp(key));
  }
  for (const value of [0, 100]) {
    assert.doesNotThrow(() => scale({ keyOpacity: value, ambientOpacity: value }));
    assert.throws(() => scale({ scrimOpacity: value }), /scrimOpacity/);
  }
});

test('Ошибки в правилах указывают уровень и поле', () => {
  function check(change, message) {
    const copy = structuredClone(rules);
    change(copy.levels);
    assert.throws(() => elevationScale(settings, copy), message);
  }
  check(levels => levels.pop(), /levels/);
  check(levels => { levels[0].height = 1; }, /level0.height/);
  check(levels => { levels[2].height = levels[1].height; }, /level2.height/);
  check(levels => { levels[2].use = ' '; }, /level2.use/);
  check(levels => levels[0].layers.push({}), /level0.layers/);
  check(levels => levels[1].layers.pop(), /level1.layers/);
  for (const key of ['offsetY', 'blur', 'spread']) {
    for (const value of [-1, null, Infinity]) {
      check(levels => { levels[3].layers[1][key] = value; }, new RegExp('level3.*' + key));
    }
  }
});
