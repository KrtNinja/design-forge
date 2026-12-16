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
  const scale = typeScale(type, typeRoles, typeRules);
  assert.deepEqual(Object.keys(typeRoles).sort(), ['body', 'display', 'headline', 'label', 'title']);
  assert.deepEqual(typeRules.sizes, ['large', 'medium', 'small']);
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

test('Шкала отклоняет пропущенные и лишние токены и неверные параметры', () => {
  const id = 'ds.sys.typescale.emphasized.label-large';
  const { [id]: original, ...rest } = type;
  const check = tokens => typeScale(tokens, typeRoles, typeRules);
  assert.throws(() => check(rest), /emphasized.label-large/);
  assert.throws(() => check({ ...type, unknown: original }), /unknown/);
  for (const change of [{ size: 0 }, { 'line-height': 1 }, { weight: 0 }, { tracking: null }]) {
    assert.throws(() => check({ ...rest, [id]: { ...original, ...change } }), /emphasized.label-large/);
  }
});

test('Иконки у текста масштабируются вместе со строкой, самостоятельная зависит от U', () => {
  const { compact, body, standalone } = icons;
  for (const [icon, style] of [
    [compact, type['ds.sys.typescale.body-small']],
    [compact, type['ds.sys.typescale.body-medium']],
    [body, type['ds.sys.typescale.body-large']],
  ]) {
    assert.ok(icon.size > 0 && icon.size <= style['line-height'], icon.name);
    assert.equal(iconSize(icon), `calc(${icon.size / 16}rem * var(--scale, 1) * var(--text-scale, 1))`);
  }
  assert.ok(standalone.sizeU > 0);
  assert.equal(iconSize(standalone), `calc(${standalone.sizeU} * var(--u))`);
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
