import assert from 'node:assert/strict';
import test from 'node:test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type from '../design/typography.json' with { type: 'json' };
import web from '../config/web.json' with { type: 'json' };
import { textStyle } from '../storybook/web.js';
import { primaryTextRoles } from '../storybook/color-palette.js';

for (const topic of ['colors', 'typography', 'spacing', 'shape', 'elevation']) {
  test(`Ядро проверяет файл оформления ${topic}.json`, () => {
    execFileSync(process.execPath, ['core/check.js', topic, `example/design/${topic}.json`]);
  });
}

test('Команда svg проверяет все рисунки набора', () => {
  const files = readdirSync('example/design/icons').filter(name => name.endsWith('.svg'));
  execFileSync(process.execPath, ['core/check.js', 'svg', ...files.map(name => 'example/design/icons/' + name)]);
});

test('Сборка базового примера сохраняет цвета всех тем и оба варианта каждого стиля', t => {
  const dir = mkdtempSync(join(tmpdir(), 'tokens-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const output = join(dir, 'tokens.json');
  execFileSync(process.execPath, ['core/build.js', 'example/design/', output]);
  const tokens = JSON.parse(readFileSync(output, 'utf8'));
  const { color } = tokens.ds.sys;
  const { palette } = JSON.parse(readFileSync('example/design/colors.json', 'utf8'));
  for (const [theme, colors] of Object.entries(palette.themes)) {
    assert.deepEqual(Object.keys(color).sort(), Object.keys(colors).sort());
    for (const [role, hex] of Object.entries(colors)) assert.equal(color[role][theme], hex);
  }
  for (const [id, style] of Object.entries(type)) {
    const value = id.split('.').reduce((group, key) => group[key], tokens);
    const { size, 'line-height': line, weight, tracking } = style;
    assert.deepEqual(value, { size, 'line-height': line, weight, tracking }, id);
  }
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

test('Настройки веб-примера не дублируют параметры теней и палитру', () => {
  assert.ok(!Object.hasOwn(web, 'shadows') && !Object.hasOwn(web, 'scrimOpacity'));
  assert.ok(!Object.hasOwn(web.guide, 'shadow') && !Object.hasOwn(web.guide, 'scrim'));
});
