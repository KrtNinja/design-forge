import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { innerRadius, parseShape, radiusForBox, shapeScale } from '../core/foundations/shape/scripts/shape.js';
import { scaleRules } from '../core/scripts/design.js';

const rules = scaleRules('shape', 'ds');

const small = 'ds.sys.shape.corner.small';
const medium = 'ds.sys.shape.corner.medium';
const large = 'ds.sys.shape.corner.large';
const settings = { [large]: 13, [small]: 2.5, [medium]: 6 };
const scale = values => shapeScale(values, rules);

test('Три независимых радиуса дают пять токенов в порядке шкалы', () => {
  const tokens = scale(settings);
  assert.deepEqual(Object.keys(tokens), ['ds.sys.shape.corner.none', small, medium, large, 'ds.sys.shape.corner.full']);
  assert.deepEqual(Object.values(tokens), [0, 2.5, 6, 13, null]);
  assert.deepEqual(scale({ ...settings, [medium]: 7.25 }), { ...tokens, [medium]: 7.25 });
  const doc = readFileSync('core/foundations/shape/README.md', 'utf8');
  const source = doc.match(/```json\n([\s\S]+?)\n```/)[1];
  assert.doesNotThrow(() => scale(parseShape(source)));
});

test('Шкала отклоняет неверный формат, пропуски, лишние и повторяющиеся имена', () => {
  for (const value of [null, 8, [], 'строка']) assert.throws(() => scale(value), /shape.json.*объект/);
  for (const id of Object.keys(settings)) {
    const { [id]: value, ...other } = settings;
    assert.throws(() => scale(other), new RegExp('Добавьте ' + id));
    const repeated = JSON.stringify(other).slice(0, -1) + `,"${id}":1,"${id}":${value}}`;
    assert.throws(() => parseShape(repeated), new RegExp(id + ' повторяется в shape.json'));
  }
  for (const key of ['ds.sys.shape.corner.none', 'ds.sys.shape.corner.full', 'extra']) {
    assert.throws(() => scale({ ...settings, [key]: 0 }), new RegExp('лишние токены.*' + key));
  }
  assert.throws(() => parseShape(String.raw`{"small":2,"sm\u0061ll":3}`), /small повторяется/);
});

test('Для каждого радиуса нужны конечное положительное число и строгий порядок', () => {
  for (const id of Object.keys(settings)) {
    for (const value of [0, -1, null, true, '4', {}, [], NaN, Infinity]) {
      assert.throws(() => scale({ ...settings, [id]: value }), new RegExp(id + '.*число больше нуля'));
    }
  }
  for (const value of [2.5, 2]) {
    assert.throws(() => scale({ ...settings, [medium]: value }), /medium должен быть больше .*small/);
  }
  for (const value of [6, 5]) {
    assert.throws(() => scale({ ...settings, [large]: value }), /large должен быть больше .*medium/);
  }
});

test('Полное скругление и предел числового радиуса зависят от меньшей стороны', () => {
  const full = scale(settings)['ds.sys.shape.corner.full'];
  for (const [width, height] of [[31, 31], [31, 64], [64, 31]]) {
    assert.equal(radiusForBox(full, width, height, 0.5), 15.5);
    assert.equal(radiusForBox(15.5, width, height), 15.5);
    assert.equal(radiusForBox(13, width, height, 2), 15.5);
  }
  assert.equal(radiusForBox(0, 72, 32, 2), 0);
  assert.equal(radiusForBox(6, 72, 32, 1.25), 7.5);
  assert.equal(radiusForBox(6, 92, 48, 1.25), 7.5);
  assert.equal(radiusForBox(full, 92, 48), 24);
});

test('Внутренний радиус учитывает рамку и отступ, сохраняет дроби и ограничен нулём', () => {
  const outer = radiusForBox(13, 60, 20);
  assert.equal(innerRadius(outer, 0), 10);
  assert.equal(innerRadius(outer, 1 + 4.25), 4.75);
  assert.equal(innerRadius(outer, 10), 0);
  assert.equal(innerRadius(outer, 14), 0);
  for (const value of [-1, Infinity, NaN, '4', undefined]) {
    assert.throws(() => innerRadius(value, 0), /Радиус и расстояние/);
    assert.throws(() => innerRadius(4, value), /Радиус и расстояние/);
    assert.throws(() => radiusForBox(value, 32, 32), /Радиус и масштаб/);
    assert.throws(() => radiusForBox(4, value, 32), /ширину и высоту/);
  }
  assert.throws(() => radiusForBox(null, 32, 0), /ширину и высоту/);
  assert.throws(() => radiusForBox(4, 32, 32, -1), /Радиус и масштаб/);
});
