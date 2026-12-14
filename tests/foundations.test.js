import assert from 'node:assert/strict';
import test from 'node:test';
import type from '../docs/typography-scale.json' with { type: 'json' };
import icons from '../docs/icon-scale.json' with { type: 'json' };
import levels from '../docs/elevation-scale.json' with { type: 'json' };
import web from '../examples/web.json' with { type: 'json' };
import { unitPx } from '../examples/web.js';

test('Веб сохраняет дробные размеры при изменении корневого кегля', () => {
  assert.deepEqual([16, 18, 20, 24].map(unitPx), [4, 4.5, 5, 6]);
  assert.equal(6 * unitPx(18), 27);
  assert.equal(6 * unitPx(20), 30);
});

test('Шкала текста в T сохраняет кегль и высоту строки в веб-примере', () => {
  const t = unitPx(16);
  const sizes = Object.fromEntries(Object.entries(type).map(([role, { sizeT, lineT }]) =>
    [role, [sizeT * t, lineT * t]]));
  assert.deepEqual(sizes, {
    body: [16, 24], data: [14, 20], caption: [12, 16], page: [20, 28],
    section: [16, 24], group: [14, 20], number: [24, 32],
  });
});

test('Иконки у текста растут со строкой, самостоятельная сохраняет размер', () => {
  const units = { U: unitPx(16), T: unitPx(16) * 1.25 };
  const size = icon => icon.units * units[icon.base];
  assert.equal(size(icons.compact), 20);
  assert.equal(size(icons.body), 25);
  assert.equal(size(icons.standalone), 24);
  assert.ok(size(icons.compact) <= type.caption.lineT * units.T);
  assert.ok(size(icons.body) <= type.body.lineT * units.T);
});

test('Каждому общему уровню глубины соответствуют параметры тени для веба', () => {
  assert.deepEqual(Object.keys(web.shadows), levels.map(item => String(item.level)));
  for (const { level } of levels) {
    const shadows = web.shadows[level];
    assert.equal(shadows.length, level === 0 ? 0 : 2);
    for (const { offsetY, blur, spread, opacity } of shadows) {
      assert.ok([offsetY, blur, spread, opacity].every(Number.isFinite));
      assert.ok(blur >= 0 && opacity >= 0 && opacity <= 100);
    }
  }
});
