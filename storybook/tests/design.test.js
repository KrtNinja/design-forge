import assert from 'node:assert/strict';
import test from 'node:test';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import pairs from '../../example-design/foundations/typography.json' with { type: 'json' };
import web from '../config/web.json' with { type: 'json' };
import { primaryTextRoles } from '../color-palette.js';

const type = {};
for (const [name, { emphasized, ...base }] of Object.entries(pairs)) {
  type['ds.sys.typescale.' + name] = base;
  type['ds.sys.typescale.emphasized.' + name] = { ...base, ...emphasized };
}

for (const topic of ['colors', 'typography', 'spacing', 'shape', 'elevation', 'state']) {
  test(`Ядро проверяет файл оформления ${topic}.json`, () => {
    execFileSync(process.execPath, ['core/scripts/check.js', `example-design/foundations/${topic}.json`]);
  });
}

test('Команда svg проверяет все рисунки набора', () => {
  const files = readdirSync('example-design/resources/icons').filter(name => name.endsWith('.svg'));
  execFileSync(process.execPath, ['core/scripts/check.js', 'svg', ...files.map(name => 'example-design/resources/icons/' + name)]);
});

test('Токены базового примера содержат цвета всех тем и оба варианта каждого стиля', () => {
  const tokens = JSON.parse(readFileSync('example-design/tokens.json', 'utf8'));
  const { $type, ...color } = tokens.ds.sys.color;
  assert.equal($type, 'color');
  const { palette } = JSON.parse(readFileSync('example-design/foundations/colors.json', 'utf8'));
  for (const [theme, colors] of Object.entries(palette.themes)) {
    assert.deepEqual(Object.keys(color).sort(), Object.keys(colors).sort());
    for (const [role, hex] of Object.entries(colors)) assert.equal(color[role].$value[theme], hex);
  }
  for (const [id, style] of Object.entries(type)) {
    const value = id.split('.').reduce((group, key) => group[key], tokens);
    const { size, 'line-height': line, weight, tracking } = style;
    assert.deepEqual(value.$value, { size, 'line-height': line, weight, tracking }, id);
  }
});

test('Подписи к примерам не привязаны к единицам CSS', () => {
  for (const file of readdirSync('storybook').filter(name => name.endsWith('.html'))) {
    const text = readFileSync('storybook/' + file, 'utf8').replace(/<[^>]*>/g, '');
    assert.doesNotMatch(text, /\b(?:px|rem)\b|\d(?:px|rem)\b|корнев\S* кегл/iu, file);
  }
});

test('К светлой и тёмной надписям пример подбирает разные варианты для сравнения', () => {
  const neutrals = { 'surface-container': '#FFFFFF', surface: '#F2F3F6', 'on-surface': '#262626' };
  assert.deepEqual(primaryTextRoles({ ...neutrals, 'on-primary': '#FFFFFF' }), ['on-surface', 'on-primary']);
  assert.deepEqual(primaryTextRoles({ ...neutrals, 'on-primary': '#131618' }), ['surface-container', 'on-primary']);
});

test('Все параметры текста из шкалы передаются в CSS', () => {
  const css = readFileSync('web/tokens.css', 'utf8');
  for (const [id, style] of Object.entries(type)) {
    const { size, 'line-height': line, weight, tracking } = style;
    const prefix = '--' + id.replaceAll('.', '-');
    assert.ok(css.includes(`${prefix}-size: ${size / 16}rem;`), id);
    assert.ok(css.includes(`${prefix}-line-height: calc(${line} / ${size});`), id);
    assert.ok(css.includes(`${prefix}-line-height-length: ${line / 16}rem;`), id);
    assert.ok(css.includes(`${prefix}-weight: ${weight};`), id);
    assert.ok(css.includes(`${prefix}-tracking: calc(${tracking}em / ${size});`), id);
  }
});

test('Настройки веб-примера не дублируют параметры теней и палитру', () => {
  assert.ok(!Object.hasOwn(web, 'shadows') && !Object.hasOwn(web, 'scrimOpacity'));
  assert.ok(!Object.hasOwn(web.guide, 'shadow') && !Object.hasOwn(web.guide, 'scrim'));
});

test('Изменение и сброс цвета используют переменную открытой дизайн-системы', async t => {
  const elements = new Map();
  globalThis.customElements = { get: key => elements.get(key), define: (key, value) => elements.set(key, value) };
  globalThis.HTMLElement = class {};
  t.after(() => {
    delete globalThis.HTMLElement;
    delete globalThis.customElements;
  });
  await import('../color-picker.js');
  const Pair = elements.get('color-pair');
  for (const prefix of ['ds', 'alpha', 'a-2']) {
    const overrides = new Map();
    const sample = { style: {
      setProperty: (key, value) => overrides.set(key, value),
      removeProperty: key => overrides.delete(key),
    } };
    const reset = {};
    const field = { name: 'primary', value: '#123456', defaultValue: '#123456', previousElementSibling: {}, focus() {} };
    const pair = new Pair();
    pair.closest = selector => selector === '.guide' && { dataset: { prefix } };
    pair.querySelector = selector => selector === 'button' ? reset : sample;
    pair.querySelectorAll = selector => selector === 'input[type=color]' ? [field] : [];
    pair.connectedCallback();
    field.value = '#654321';
    pair.oninput();
    assert.deepEqual([...overrides], [[`--${prefix}-sys-color-primary`, field.value]]);
    reset.onclick();
    assert.equal(overrides.size, 0);
    assert.equal(field.value, field.defaultValue);
  }
});
