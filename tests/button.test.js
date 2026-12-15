import assert from 'node:assert/strict';
import test from 'node:test';
import spec from '../docs/button.json' with { type: 'json' };
import palette from '../docs/color-pairs.json' with { type: 'json' };
import typography from '../docs/typography-scale.json' with { type: 'json' };
import icons from '../docs/icon-scale.json' with { type: 'json' };
import spacing from '../docs/spacing-scale.json' with { type: 'json' };
import geometry from '../docs/geometry-scale.json' with { type: 'json' };
import web from '../examples/web.json' with { type: 'json' };
import { aaContrast, contrast } from '../examples/color-contrast.js';
import { colorThemes } from '../examples/color-palette.js';
import { appearance, buttonColors, looks, states } from '../examples/button.js';

test('Одна строка занимает 10U вместе с отступами, иконка помещается в строку', () => {
  const { line } = typography[spec.label];
  assert.equal(2 * spec.paddingBlock + line / (16 * web.unitRem), 10);
  assert.ok(icons[spec.icon].size <= line);
  assert.ok(geometry.some(step => step.units === spec.radius));
  const steps = [...spacing.layout, ...spacing.detail].map(step => step.units);
  for (const value of [spec.paddingInline, spec.paddingBlock, spec.gap]) assert.ok(steps.includes(value));
});

test('У пяти оформлений есть действие, у четырёх — оба положения переключателя', () => {
  assert.deepEqual(Object.keys(looks).sort(), ['elevated', 'filled', 'outlined', 'text', 'tonal']);
  for (const [look, variant] of Object.entries(looks)) {
    assert.ok(variant.action);
    assert.equal(Boolean(variant.off), look !== 'text');
    assert.equal(Boolean(variant.on), look !== 'text');
  }
  assert.ok(spec.selectionWidth > spec.outlineWidth);
});

test('Глубина приподнятой кнопки зависит от состояния и сохраняется при выборе', () => {
  const colors = buttonColors(colorThemes(palette)[0].colors);
  const order = Object.keys(states);
  assert.deepEqual(order, ['rest', 'disabled', 'hover', 'focus', 'pressed']);
  for (const mode of ['action', 'off', 'on']) {
    const levels = order.map(state => appearance(colors, 'elevated', mode, state).level);
    assert.deepEqual(levels, [1, 0, 2, 1, 1]);
  }
});

for (const theme of colorThemes(palette)) {
  test(`Контраст надписей, выбора и фокуса · ${theme.label}`, () => {
    const colors = buttonColors(theme.colors);
    assert.ok(contrast(colors.focus, colors.page) >= aaContrast.nonText);
    for (const [look, variant] of Object.entries(looks)) {
      for (const mode of variant.on ? ['action', 'off', 'on'] : ['action']) {
        for (const state of Object.keys(states)) {
          const id = `${look} / ${mode} / ${state}`;
          const { background, foreground, border, level } = appearance(colors, look, mode, state);
          const fill = background ?? colors.page;
          assert.ok(contrast(foreground, fill) >= aaContrast.text, id);
          if (mode === 'on') assert.ok(contrast(border, fill) >= aaContrast.nonText, id);
          if (state === 'disabled') assert.equal(level, 0, id);
          if (state === 'hover' || state === 'pressed') {
            assert.notEqual(fill, appearance(colors, look, mode, 'rest').background ?? colors.page, id);
          }
        }
      }
    }
  });
}
