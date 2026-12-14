import assert from 'node:assert/strict';
import test from 'node:test';
import button from '../docs/button.json' with { type: 'json' };
import icons from '../docs/icon-scale.json' with { type: 'json' };
import spacing from '../docs/spacing-scale.json' with { type: 'json' };
import radii from '../docs/geometry-scale.json' with { type: 'json' };
import palette from '../docs/color-pairs.json' with { type: 'json' };
import { aaContrast, contrast } from '../examples/color-contrast.js';
import { colorThemes } from '../examples/color-palette.js';

test('Иконка масштабируется с надписью и помещается в первую строку', () => {
  const icon = icons[button.iconRole];
  assert.equal(icon.base, 'T');
  assert.ok(icon.units <= button.label.lineT);
});

test('Отступы и радиус кнопки входят в шкалы Strict', () => {
  const vertical = (button.minimumHeightU - button.label.lineT) / 2;
  const steps = [...spacing.layout, ...spacing.detail].map(step => step.units);
  for (const value of [button.sideU, button.gapU, vertical]) {
    assert.ok(steps.includes(value), `Отступ ${value}U отсутствует в шкале`);
  }
  assert.ok(radii.some(step => step.units === button.radiusU));
});

function overlay(background, ink, percent) {
  return background.replace(/[0-9a-f]{2}/gi, (channel, index) => {
    const base = parseInt(channel, 16);
    const top = parseInt(ink.slice(index, index + 2), 16);
    return Math.round(base + (top - base) * percent / 100).toString(16).padStart(2, '0');
  });
}

for (const { name, colors } of colorThemes(palette)) {
  test(`Контраст надписи на кнопке при наведении и нажатии в теме ${name}`, () => {
    for (const [state, percent] of Object.entries(button.overlayPercent)) {
      for (const [ink, base] of [['on-action', 'action'], ['text', 'page'], ['text', 'surface']]) {
        const background = overlay(colors[base], colors[ink], percent);
        const ratio = contrast(colors[ink], background);
        assert.ok(ratio >= aaContrast.text, `${state}, ${ink} / ${base}: ${ratio}`);
      }
    }
  });
}
