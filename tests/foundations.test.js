import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import type from '../docs/typography-scale.json' with { type: 'json' };
import icons from '../docs/icon-scale.json' with { type: 'json' };
import levels from '../docs/elevation-scale.json' with { type: 'json' };
import web from '../examples/web.json' with { type: 'json' };
import { iconSize, textStyle } from '../examples/web.js';

test('Правила и подписи к примерам не привязаны к единицам CSS', () => {
  const pages = readdirSync('examples').filter(name => name.endsWith('.html'));
  const files = ['docs/design-system-foundations.md', ...pages.map(name => 'examples/' + name)];
  for (const file of files) {
    const text = readFileSync(file, 'utf8').replace(/<[^>]*>/g, '');
    assert.doesNotMatch(text, /\b(?:px|rem)\b|\d(?:px|rem)\b|корнев\S* кегл/iu, file);
  }
});

test('Для каждого стиля кегль и высота строки зависят от T', () => {
  for (const style of Object.values(type)) {
    const { sizeT, lineT, weight } = style;
    assert.ok(sizeT > 0 && lineT >= sizeT && weight > 0, style.name);
    const css = textStyle(style);
    assert.ok(css.includes(`${sizeT} * var(--t)`), style.name);
    assert.ok(css.includes(`${lineT} / ${sizeT}`), style.name);
    assert.ok(css.includes(`font-weight: ${weight}`), style.name);
  }
});

test('Иконки у текста масштабируются вместе со строкой, самостоятельная зависит от U', () => {
  for (const [icon, style] of [[icons.compact, type.caption], [icons.body, type.body]]) {
    assert.ok(icon.units > 0 && icon.units <= style.lineT);
    assert.equal(iconSize(icon), `calc(${icon.units} * var(--t))`);
  }
  assert.equal(iconSize(icons.standalone), `calc(${icons.standalone.units} * var(--u))`);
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
