import assert from 'node:assert/strict';
import test from 'node:test';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import type from '../design/typography.json' with { type: 'json' };
import levels from '../../docs/elevation-scale.json' with { type: 'json' };
import web from '../../docs/web.json' with { type: 'json' };
import { textStyle } from '../storybook/web.js';
import { primaryTextRoles } from '../storybook/color-palette.js';

for (const topic of ['colors', 'typography', 'spacing', 'shape']) {
  test(`Ядро проверяет файл оформления ${topic}.json`, () => {
    execFileSync(process.execPath, ['core/check.js', topic, `example/design/${topic}.json`]);
  });
}

test('Команда svg проверяет все рисунки набора', () => {
  const files = readdirSync('example/design/icons').filter(name => name.endsWith('.svg'));
  execFileSync(process.execPath, ['core/check.js', 'svg', ...files.map(name => 'example/design/icons/' + name)]);
});

test('Правила и подписи к примерам не привязаны к единицам CSS', () => {
  const files = ['docs', 'core', 'example/storybook'].flatMap(dir =>
    readdirSync(dir, { recursive: true }).filter(file => /\.(md|html)$/.test(file)).map(file => dir + '/' + file));
  for (const file of files) {
    const text = readFileSync(file, 'utf8').replace(/<[^>]*>/g, '');
    assert.doesNotMatch(text, /\b(?:px|rem)\b|\d(?:px|rem)\b|корнев\S* кегл/iu, file);
  }
});

test('К светлой и тёмной надписям пример подбирает разные варианты для сравнения', () => {
  const neutrals = { 'surface-container': '#FFFFFF', surface: '#F2F3F6', 'on-surface': '#262626' };
  assert.deepEqual(primaryTextRoles({ ...neutrals, 'on-primary': '#FFFFFF' }), ['on-surface', 'on-primary']);
  assert.deepEqual(primaryTextRoles({ ...neutrals, 'on-primary': '#131618' }), ['surface-container', 'on-primary']);
});

test('Все параметры текста из шкалы передаются в CSS', () => {
  for (const [id, style] of Object.entries(type)) {
    const { size, 'line-height': line, weight, tracking } = style;
    const css = textStyle(style);
    assert.ok(css.includes(`${size / 16}rem * var(--scale, 1) * var(--text-scale, 1)`), id);
    assert.ok(css.includes(`${line} / ${size}`), id);
    assert.ok(css.includes(`font-weight: ${weight}`), id);
    assert.ok(css.includes(`letter-spacing: calc(${tracking}em / ${size})`), id);
  }
});

test('В настройках веб-примера храним непрозрачность затемнения, цвета берём из палитры', () => {
  assert.ok(Number.isFinite(web.scrimOpacity) && web.scrimOpacity >= 0 && web.scrimOpacity <= 100);
  assert.ok(!Object.hasOwn(web.guide, 'shadow') && !Object.hasOwn(web.guide, 'scrim'));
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
