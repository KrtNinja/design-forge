import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import type from '../docs/typography-scale.json' with { type: 'json' };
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

test('Примеры используют кегль, высоту строки и насыщенность каждого стиля', () => {
  for (const style of Object.values(type)) {
    const { size, line, weight } = style;
    assert.ok(size > 0 && line >= size && weight > 0, style.name);
    const css = textStyle(style);
    assert.ok(css.includes(`${size / 16}rem * var(--scale, 1) * var(--text-scale, 1)`), style.name);
    assert.ok(css.includes(`${line} / ${size}`), style.name);
    assert.ok(css.includes(`font-weight: ${weight}`), style.name);
  }
});

test('Иконки у текста масштабируются вместе со строкой, самостоятельная зависит от U', () => {
  const { compact, body, standalone } = icons;
  for (const [icon, style] of [[compact, type.caption], [compact, type.data], [body, type.body]]) {
    assert.ok(icon.size > 0 && icon.size <= style.line, style.name);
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
