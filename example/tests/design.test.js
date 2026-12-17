import assert from 'node:assert/strict';
import test from 'node:test';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import type from '../design/typography.json' with { type: 'json' };
import typeRules from '../../core/typography/typography.rules.json' with { type: 'json' };
import icons from '../../docs/icon-scale.json' with { type: 'json' };
import web from '../../docs/web.json' with { type: 'json' };
import { iconSize, textStyle } from '../storybook/web.js';
import { primaryTextRoles } from '../storybook/color-palette.js';

for (const topic of ['colors', 'typography', 'spacing', 'elevation']) {
  test(`Ядро проверяет файл оформления ${topic}.json`, () => {
    const files = [`example/design/${topic}.json`];
    if (topic === 'typography') files.push('docs/icon-scale.json');
    execFileSync(process.execPath, ['core/check.js', topic, ...files]);
  });
}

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

test('Иконки у текста масштабируются вместе со строкой, самостоятельная сохраняет размер', () => {
  const { standalone } = icons;
  for (const key of new Set(Object.values(typeRules.icons))) {
    const icon = icons[key];
    assert.equal(iconSize(icon), `calc(${icon.size / 16}rem * var(--scale, 1) * var(--text-scale, 1))`);
  }
  assert.ok(standalone.size > 0);
  assert.equal(iconSize(standalone), `calc(${standalone.size / 16}rem * var(--scale, 1))`);
});

test('Настройки веб-примера не дублируют параметры теней и палитру', () => {
  assert.ok(!Object.hasOwn(web, 'shadows') && !Object.hasOwn(web, 'scrimOpacity'));
  assert.ok(!Object.hasOwn(web.guide, 'shadow') && !Object.hasOwn(web.guide, 'scrim'));
});
