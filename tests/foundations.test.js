import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import type from '../docs/typography/typography.json' with { type: 'json' };
import typeRoles from '../docs/typography/typography-roles.json' with { type: 'json' };
import typeRules from '../docs/typography/typography.rules.json' with { type: 'json' };
import { typeScale } from '../examples/typography.js';
import icons from '../docs/icon-scale.json' with { type: 'json' };
import levels from '../docs/elevation-scale.json' with { type: 'json' };
import web from '../docs/web.json' with { type: 'json' };
import { iconSize, textStyle } from '../examples/web.js';

test('Правила и подписи к примерам не привязаны к единицам CSS', () => {
  const pages = readdirSync('examples').filter(name => name.endsWith('.html'));
  const docs = readdirSync('docs', { recursive: true }).filter(name => name.endsWith('.md'));
  const files = [...docs.map(name => 'docs/' + name), ...pages.map(name => 'examples/' + name)];
  for (const file of files) {
    const text = readFileSync(file, 'utf8').replace(/<[^>]*>/g, '');
    assert.doesNotMatch(text, /\b(?:px|rem)\b|\d(?:px|rem)\b|корнев\S* кегл/iu, file);
  }
});

test('Для пяти ролей Material есть по три размера в обоих вариантах', () => {
  const scale = typeScale(type, typeRoles, typeRules, icons);
  assert.deepEqual(Object.keys(typeRoles).sort(), ['body', 'display', 'headline', 'label', 'title']);
  assert.deepEqual(typeRules.sizesDescending, ['large', 'medium', 'small']);
  assert.deepEqual(scale.map(group => group.prefix), ['ds.sys.typescale', 'ds.sys.typescale.emphasized']);
  assert.equal(Object.keys(type).length, 30);
  for (const [id, style] of Object.entries(type)) {
    const { size, 'line-height': line, weight, tracking } = style;
    const css = textStyle(style);
    assert.ok(css.includes(`${size / 16}rem * var(--scale, 1) * var(--text-scale, 1)`), id);
    assert.ok(css.includes(`${line} / ${size}`), id);
    assert.ok(css.includes(`font-weight: ${weight}`), id);
    assert.ok(css.includes(`letter-spacing: calc(${tracking}em / ${size})`), id);
  }
});

// Собираем другую шкалу по справочнику и правилам, без значений из typography.json.
function customScale() {
  const sizes = {
    display: [52, 42, 34], headline: [31, 27, 24], title: [21, 18, 15],
    body: [17, 15, 13], label: [15, 13, 12],
  };
  const { base, emphasized } = typeRules.variants;
  const tokens = {};
  for (const role of Object.keys(typeRoles)) {
    for (const [i, level] of typeRules.sizesDescending.entries()) {
      const size = sizes[role][i];
      const key = `${role}-${level}`;
      const metrics = { size, 'line-height': size + 7 };
      tokens[`${base.prefix}.${key}`] = { ...metrics, weight: 400, tracking: -0.1 };
      tokens[`${emphasized.prefix}.${key}`] = { ...metrics, weight: 700, tracking: 0.1255 };
    }
  }
  return tokens;
}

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

test('Иконки у текста масштабируются вместе со строкой, самостоятельная сохраняет размер', () => {
  const { standalone } = icons;
  for (const key of new Set(Object.values(typeRules.icons))) {
    const icon = icons[key];
    assert.equal(iconSize(icon), `calc(${icon.size / 16}rem * var(--scale, 1) * var(--text-scale, 1))`);
  }
  assert.ok(standalone.size > 0);
  assert.equal(iconSize(standalone), `calc(${standalone.size / 16}rem * var(--scale, 1))`);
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
